import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/**
 * ResponsiveSelect — drop-in replacement for the Radix <Select> used in
 * Pipeline / SalesV2 forms.
 *
 * Desktop (>=768px): renders the existing Radix <Select>, preserving the
 *   current trigger/content styling and keyboard behaviour exactly.
 * Mobile (<768px): opens an accessible bottom action-sheet (vaul Drawer)
 *   with large touch targets, a selected-option indicator, safe-area
 *   padding, a scrollable option list, Escape dismissal, and focus
 *   restoration to the trigger — without changing the selection on cancel.
 *
 * Props:
 *   value, onChange(value), options: [{ value, label, group?, disabled? }],
 *   placeholder, disabled, title (drawer heading), id, className
 */
export default function ResponsiveSelect({
  value,
  onChange,
  options = [],
  placeholder = "",
  disabled = false,
  title = "Select an option",
  id = undefined,
  className = "",
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef(null);

  const groups = React.useMemo(() => {
    const map = new Map();
    for (const opt of options) {
      const g = opt.group || "";
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(opt);
    }
    return Array.from(map.entries());
  }, [options]);

  const selectedLabel =
    options.find((o) => o.value === value)?.label || placeholder || "";

  const handlePick = (v) => {
    onChange?.(v);
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  if (!isMobile) {
    return (
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id} className={className}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {groups.map(([group, opts]) => (
            <React.Fragment key={group || "_default"}>
              {group && <SelectLabel>{group}</SelectLabel>}
              {opts.map((opt) => (
                <SelectItem
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                >
                  {opt.label}
                </SelectItem>
              ))}
            </React.Fragment>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          "flex min-h-[44px] w-full items-center justify-between whitespace-nowrap rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
          className
        )}
      >
        <span className={value ? "text-foreground" : "text-muted-foreground"}>
          {selectedLabel}
        </span>
        <ChevronDown className="h-4 w-4 opacity-50" />
      </button>

      <Drawer open={open} onOpenChange={setOpen} shouldScaleBackground={false}>
        <DrawerContent className="max-h-[82vh]">
          <DrawerHeader className="pb-2 text-left">
            <DrawerTitle>{title}</DrawerTitle>
            {placeholder && (
              <DrawerDescription>{placeholder}</DrawerDescription>
            )}
          </DrawerHeader>
          <div
            role="listbox"
            aria-label={title}
            className="bot-scrollbar max-h-[60vh] overflow-y-auto overscroll-contain px-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {groups.map(([group, opts]) => (
              <div key={group || "_default"} role="group">
                {group && (
                  <p className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group}
                  </p>
                )}
                {opts.map((opt) => {
                  const selected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      disabled={opt.disabled}
                      onClick={() => handlePick(opt.value)}
                      className={cn(
                        "flex min-h-[52px] w-full items-center justify-between rounded-md px-3 py-3 text-left text-base transition-colors",
                        selected
                          ? "bg-gold/10 text-gold"
                          : "text-foreground hover:bg-white/5 active:bg-white/10",
                        opt.disabled && "pointer-events-none opacity-50"
                      )}
                    >
                      <span className="min-w-0 break-words">{opt.label}</span>
                      {selected && (
                        <Check className="h-4 w-4 shrink-0 text-gold" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}