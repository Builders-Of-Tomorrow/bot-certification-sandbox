import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useAuth } from "@/lib/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { searchPages } from "@/lib/pageSearchIndex";
import { cn } from "@/lib/utils";

/**
 * GlobalSearch — page/feature search available across the authenticated app.
 *
 * Desktop: a field-style trigger in the top bar + Ctrl/Cmd+K opens a dialog.
 * iPhone: an icon trigger in the top bar opens a bottom sheet (Drawer).
 *
 * Searches page titles, descriptions, and aliases (case-insensitive). Shows
 * authorized shortcuts when the input is empty and a message when nothing
 * matches. Selecting a result navigates to the existing route and closes the
 * search. Workspace selection and tab-memory are untouched (we only navigate).
 *
 * This searches PAGES/FEATURES only — it never queries business records.
 */
export default function GlobalSearch() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  // Ctrl/Cmd+K toggles the search.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Reset + focus on open.
  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [open]);

  const results = useMemo(() => searchPages(user, query), [user, query]);

  // Reset active index when the query changes; clamp when results shrink.
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => {
    if (active >= results.length) setActive(Math.max(0, results.length - 1));
  }, [results, active]);

  const select = (route) => {
    setOpen(false);
    setQuery("");
    navigate(route);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = results[active];
      if (r) select(r.route);
    }
  };

  const renderResults = () => {
    if (results.length === 0) {
      return (
        <div className="px-3 py-10 text-center text-sm text-muted-foreground">
          {query.trim() ? "No pages match your search." : "No pages available for your account."}
        </div>
      );
    }
    return (
      <ul role="listbox" aria-label="Search results" className="space-y-0.5">
        {results.map((p, i) => {
          const Icon = p.icon;
          return (
            <li key={p.route} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseMove={() => { if (i !== active) setActive(i); }}
                onClick={() => select(p.route)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-3 py-3 text-left min-h-[48px] transition-colors",
                  i === active ? "bg-gold/10 text-gold" : "text-foreground hover:bg-white/5"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  const inputEl = (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Search pages…"
        aria-label="Search pages"
        aria-autocomplete="list"
        className="w-full rounded-md border border-border bg-transparent pl-9 pr-9 h-11 text-base md:text-sm outline-none focus:ring-1 focus:ring-gold"
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  // One responsive trigger — mobile icon, desktop field with ⌘K hint.
  const trigger = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Search pages"
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground lg:h-9 lg:w-52 lg:justify-start lg:gap-2 lg:px-3"
    >
      <Search className="h-5 w-5 lg:h-4 lg:w-4" aria-hidden="true" />
      <span className="hidden flex-1 text-left text-sm lg:inline">Search pages…</span>
      <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-[10px] font-mono lg:inline">⌘K</kbd>
    </button>
  );

  if (isMobile) {
    return (
      <>
        {trigger}
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[82dvh]">
            <DrawerHeader className="pb-2">
              <DrawerTitle>Search pages</DrawerTitle>
            </DrawerHeader>
            <div className="px-4 pb-2">{inputEl}</div>
            <div className="bot-scrollbar max-h-[60dvh] overflow-y-auto px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {renderResults()}
            </div>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg gap-0 overflow-hidden p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Search pages</DialogTitle>
          </DialogHeader>
          <div className="border-b border-border p-3 pr-12">{inputEl}</div>
          <div className="bot-scrollbar max-h-[55vh] overflow-y-auto p-2">{renderResults()}</div>
        </DialogContent>
      </Dialog>
    </>
  );
}