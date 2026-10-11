import React, { useId, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import StatusBadge from "@/components/bot/StatusBadge";
import { Loader2, AlertTriangle, Lock, ShieldAlert, ChevronDown, Inbox, ArrowRight } from "lucide-react";

/**
 * DashboardCard — reusable foundation card for the BOT Control Center.
 *
 * Renders exactly one primary body state at a time, by priority:
 *   1. permissionRestricted  2. disabledModule  3. error
 *   4. loading               5. empty          6. normal content
 *
 * The header (title/eyebrow/icon/status/badge/action/collapse) always renders.
 * `summary` renders only in normal and empty states. `children` render only in
 * the normal state. The footer renders when a last-updated timestamp or a
 * click-through route is supplied.
 *
 * Reuses existing BOT tokens (bot-card, gold, font-heading) — no second visual system.
 */
export default function DashboardCard({
  title,
  eyebrow,
  icon: Icon,
  status = null,
  statusTone = "slate",
  badge = null,
  summary = null,
  children = null,
  loading = false,
  empty = false,
  error = null,
  permissionRestricted = false,
  disabledModule = false,
  lastUpdated = null,
  to = null,
  action = null,
  collapsible = false,
  defaultOpen = true,
  emptyIcon: EmptyIcon = Inbox,
  emptyTitle = "Nothing here yet",
  emptyDescription = "",
  className = "",
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();

  const state = permissionRestricted
    ? "permissionRestricted"
    : disabledModule
    ? "disabledModule"
    : error
    ? "error"
    : loading
    ? "loading"
    : empty
    ? "empty"
    : "normal";

  const lastUpdatedLabel = (() => {
    if (!lastUpdated) return null;
    try {
      const d = lastUpdated instanceof Date ? lastUpdated : new Date(lastUpdated);
      return isNaN(d.getTime()) ? null : d.toLocaleString();
    } catch {
      return null;
    }
  })();

  const showSummary = summary != null && (state === "normal" || state === "empty");

  return (
    <section className={cn("bot-card overflow-hidden animate-fade-in", className)} aria-label={title}>
      <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start gap-2.5">
          {Icon && (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-gold" aria-hidden="true">
              <Icon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            {eyebrow && <p className="text-[10px] uppercase tracking-[0.18em] text-gold">{eyebrow}</p>}
            <h3 className="font-heading text-sm font-semibold tracking-tight text-foreground">{title}</h3>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {status && <StatusBadge tone={statusTone}>{status}</StatusBadge>}
          {badge != null && (
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-gold/15 px-1.5 text-[11px] font-bold text-gold">
              {badge}
            </span>
          )}
          {action}
          {collapsible && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls={bodyId}
              aria-label={open ? "Collapse section" : "Expand section"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", open ? "rotate-180" : "rotate-0")} />
            </button>
          )}
        </div>
      </header>

      {showSummary && <div className="px-4 py-3 sm:px-5 sm:py-4">{summary}</div>}

      <div id={bodyId} className={cn("px-4 py-4 sm:px-5", collapsible && !open && "hidden")}>
        {state === "permissionRestricted" && (
          <StateBlock
            icon={Lock}
            tone="amber"
            title={typeof permissionRestricted === "string" ? permissionRestricted : "Permission required"}
            description="You don't have access to this data. Contact an admin if you believe this is an error."
          />
        )}
        {state === "disabledModule" && (
          <StateBlock
            icon={ShieldAlert}
            tone="amber"
            title={typeof disabledModule === "string" ? `${disabledModule} is disabled` : "Module disabled"}
            description="No new operations. Existing records and history are preserved and reachable from the Action Center."
          />
        )}
        {state === "error" && (
          <StateBlock
            icon={AlertTriangle}
            tone="red"
            title="Couldn't load"
            description={typeof error === "string" && error ? error : "Something went wrong fetching this data. Try again."}
          />
        )}
        {state === "loading" && (
          <div className="flex min-h-[88px] items-center justify-center" role="status" aria-live="polite">
            <Loader2 className="h-5 w-5 animate-spin text-gold" />
            <span className="sr-only">Loading…</span>
          </div>
        )}
        {state === "empty" && (
          <div className="flex min-h-[88px] flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-muted-foreground" aria-hidden="true">
              <EmptyIcon className="h-4 w-4" />
            </div>
            <p className="font-heading text-sm font-medium text-foreground">{emptyTitle}</p>
            {emptyDescription && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{emptyDescription}</p>}
          </div>
        )}
        {state === "normal" && children}
      </div>

      {(lastUpdatedLabel || to) && (
        <footer className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5 sm:px-5">
          {lastUpdatedLabel ? (
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Updated {lastUpdatedLabel}</p>
          ) : (
            <span />
          )}
          {to && (
            <Link
              to={to}
              className="inline-flex min-h-[44px] items-center gap-1 rounded text-[11px] font-medium text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
            >
              Open <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </footer>
      )}
    </section>
  );
}

function StateBlock({ icon: Icon, tone, title, description }) {
  const toneClass = tone === "red" ? "text-red-300" : tone === "amber" ? "text-amber-300" : "text-muted-foreground";
  return (
    <div className="flex min-h-[88px] items-start gap-3 py-1">
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", toneClass)} aria-hidden="true" />
      <div>
        <p className={cn("font-heading text-sm font-medium", toneClass)}>{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}