import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Pause, Play, AlertTriangle, ChevronDown, Check, ArrowLeft } from "lucide-react";
import NotificationsBell from "@/components/bot/NotificationsBell";
import SafetyDrawer from "@/components/bot/SafetyDrawer";
import GlobalSearch from "@/components/bot/GlobalSearch";
import ResponsiveHeaderPanel from "@/components/bot/ResponsiveHeaderPanel";
import { useClient } from "@/lib/ClientContext";
import { useCompactHeader } from "@/hooks/use-compact-header";
import { cn } from "@/lib/utils";

const WORKSPACE_ROOTS = new Set([
  "/", "/pipeline", "/missions", "/opportunities", "/approvals",
  "/trust", "/proof", "/report", "/connect", "/safety",
]);

export default function TopBar({ paused, onTogglePause }) {
  const { profiles, selectedProfile, selectClient } = useClient();
  const [open, setOpen] = useState(false);
  const compact = useCompactHeader();
  const location = useLocation();
  const navigate = useNavigate();
  const showBack = compact && !WORKSPACE_ROOTS.has(location.pathname);

  const select = (id) => {
    selectClient(id);
    setOpen(false);
  };

  const workspaceButton = (
    <button type="button" aria-label="Switch workspace" className="bot-workspace-trigger">
      <span className="h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-sm font-semibold leading-tight" title={selectedProfile?.business_name}>
          {selectedProfile?.business_name || "Select client"}
        </span>
        <span className="block truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Workspace</span>
      </span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );

  return (
    <header className="bot-topbar border-b border-border bg-background/80 backdrop-blur-md">
      <div className="bot-workspace-group">
        <div className="radar-reticle-mini bot-header-reticle shrink-0" aria-hidden="true"><i /></div>
        {showBack && (
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="bot-header-back">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Back</span>
          </button>
        )}
        <ResponsiveHeaderPanel
          open={open} onOpenChange={setOpen} trigger={workspaceButton}
          title="Switch workspace" align="start" desktopWidth={288}
        >
          {profiles.map((p) => (
            <button key={p.id} onClick={() => select(p.id)}
              className={cn("flex min-h-[44px] w-full min-w-0 items-center justify-between gap-2 rounded-md px-3 py-3 text-left text-sm hover:bg-white/5", p.id === selectedProfile?.id && "bg-gold/10 text-gold")}>
              <span className="min-w-0 flex-1 truncate font-medium" title={p.business_name}>{p.business_name}</span>
              {p.id === selectedProfile?.id && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
            </button>
          ))}
        </ResponsiveHeaderPanel>
      </div>
      <div className="bot-header-search"><GlobalSearch /></div>
      <div className="bot-header-actions">
        <SafetyDrawer />
        <NotificationsBell />
        <button type="button" onClick={onTogglePause} aria-label={paused ? "Resume automation" : "Pause automation"}
          className={cn("bot-header-pause inline-flex items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold",
            paused ? "border-gold/40 bg-gold/10 text-gold" : "border-alert/40 bg-alert/10 text-alert hover:bg-alert/20")}>
          {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
          <span className="bot-header-control-label">{paused ? "Resume" : "Pause"}</span>
        </button>
      </div>
    </header>
  );
}

export function PausedBanner({ paused }) {
  if (!paused) return null;
  return (
    <div className="bot-paused-banner border-b border-gold/30 bg-gold/10 text-xs text-gold">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0">BOT automation is paused. No new actions will execute. Historical data is preserved.</span>
    </div>
  );
}
