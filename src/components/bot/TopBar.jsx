import React, { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Pause, Play, AlertTriangle, ChevronDown, Check, ArrowLeft } from "lucide-react";
import NotificationsBell from "@/components/bot/NotificationsBell";
import SafetyDrawer from "@/components/bot/SafetyDrawer";
import GlobalSearch from "@/components/bot/GlobalSearch";
import { useClient } from "@/lib/ClientContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

// Routes where the workspace selector stays visible on mobile (the primary
// tab roots). On every other route, mobile shows a Back button instead.
const WORKSPACE_ROOTS = new Set([
  "/", "/pipeline", "/missions", "/trust", "/proof", "/report", "/connect", "/safety",
]);

export default function TopBar({ paused, onTogglePause }) {
  const { profiles, selectedProfile, selectClient } = useClient();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const isMobile = useIsMobile();
  const location = useLocation();
  const navigate = useNavigate();

  const showBack = isMobile && !WORKSPACE_ROOTS.has(location.pathname);

  useEffect(() => {
    if (isMobile) return; // Drawer handles its own dismiss
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [isMobile]);

  const select = (id) => {
    selectClient(id);
    setOpen(false);
  };

  const workspaceButton = (
    <button
      onClick={() => setOpen(true)}
      className="flex min-h-[44px] min-w-0 max-w-[160px] items-center gap-1.5 rounded-md border border-border bg-card px-2 py-2 text-left transition-colors hover:bg-white/5 sm:gap-2 sm:px-3"
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-gold" />
      <div className="min-w-0">
        <p className="truncate font-display text-sm font-semibold leading-none">
          {selectedProfile?.business_name || "Select client"}
        </p>
        <p className="mt-0.5 truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Workspace</p>
      </div>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
    </button>
  );

  return (
    <header
      className="bot-topbar sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border bg-background/80 px-3 backdrop-blur-md sm:gap-3 sm:px-6"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingLeft: "max(env(safe-area-inset-left), 0.75rem)",
        paddingRight: "max(env(safe-area-inset-right), 0.75rem)",
        height: "calc(var(--bot-topbar-height, 4rem) + env(safe-area-inset-top))",
      }}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <div className="radar-reticle-mini shrink-0 max-[380px]:hidden" aria-hidden="true"><i /></div>
        {showBack ? (
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium transition-colors hover:bg-white/5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="select-none">Back</span>
          </button>
        ) : isMobile ? (
          <>
            {workspaceButton}
            <Drawer open={open} onOpenChange={setOpen}>
              <DrawerContent className="max-h-[82dvh]">
                <DrawerHeader className="pb-2">
                  <DrawerTitle>Switch workspace</DrawerTitle>
                </DrawerHeader>
                <div className="bot-scrollbar max-h-[70dvh] overflow-y-auto px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => select(p.id)}
                      className={cn(
                        "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-md px-3 py-3 text-left text-sm transition-colors hover:bg-white/5",
                        p.id === selectedProfile?.id && "bg-gold/10 text-gold"
                      )}
                    >
                      <span className="truncate font-medium">{p.business_name}</span>
                      {p.id === selectedProfile?.id && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  ))}
                </div>
              </DrawerContent>
            </Drawer>
          </>
        ) : (
          <div className="relative min-w-0" ref={ref}>
            {workspaceButton}
            {open && (
              <div className="absolute left-0 top-12 z-50 w-72 max-w-[calc(100vw-2rem)] bot-card overflow-hidden">
                <div className="border-b border-border px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Switch workspace</p>
                </div>
                <div className="max-h-72 overflow-y-auto bot-scrollbar">
                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => select(p.id)}
                      className={cn(
                        "flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-white/5",
                        p.id === selectedProfile?.id && "bg-gold/10 text-gold"
                      )}
                    >
                      <span className="truncate">{p.business_name}</span>
                      {p.id === selectedProfile?.id && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        <GlobalSearch />
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <SafetyDrawer />
        <NotificationsBell />
        <button
          onClick={onTogglePause}
          aria-label={paused ? "Resume automation" : "Pause automation"}
          className={cn(
            "inline-flex min-h-[44px] min-w-[44px] select-none items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors",
            paused
              ? "border-gold/40 bg-gold/10 text-gold"
              : "border-alert/40 bg-alert/10 text-alert hover:bg-alert/20"
          )}
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          <span className="hidden select-none sm:inline">{paused ? "Resume" : "Pause"}</span>
        </button>
      </div>
    </header>
  );
}

export function PausedBanner({ paused }) {
  if (!paused) return null;
  return (
    <div className="flex items-center gap-2 border-b border-gold/30 bg-gold/10 px-4 py-2 text-xs text-gold sm:px-6">
      <AlertTriangle className="h-3.5 w-3.5" />
      BOT automation is paused. No new actions will execute. Historical data is preserved.
    </div>
  );
}