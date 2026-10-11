import React, { useEffect, useState, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useClient } from "@/lib/ClientContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

export default function SafetyDrawer() {
  const { selectedProfileId } = useClient();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({ approvals: 0, failedTasks: 0, rollbacks: 0 });
  const ref = useRef(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!selectedProfileId) return;
    let active = true;
    (async () => {
      try {
        const [approvals, failed, rollbacks] = await Promise.all([
          base44.entities.Approval.filter({ business_profile_id: selectedProfileId, status: "pending" }, "-created_date", 50),
          base44.entities.AITask.filter({ business_profile_id: selectedProfileId, status: "failed" }, "-created_date", 50),
          base44.entities.Rollback.filter({ business_profile_id: selectedProfileId }, "-created_date", 50),
        ]);
        if (!active) return;
        setCounts({
          approvals: (approvals || []).length,
          failedTasks: (failed || []).length,
          rollbacks: (rollbacks || []).length,
        });
      } catch {
        // safety counts are best-effort
      }
    })();
    return () => { active = false; };
  }, [selectedProfileId, location.pathname, open]);

  useEffect(() => {
    if (isMobile) return; // Drawer handles its own dismiss
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [isMobile]);

  const total = counts.approvals + counts.failedTasks + counts.rollbacks;

  const trigger = (
    <button
      onClick={() => setOpen((o) => !o)}
      className="relative inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      aria-label="Action Center"
    >
      <ShieldAlert className="h-4 w-4" />
      <span className="hidden sm:inline">Action Center</span>
      {total > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-alert px-1 text-[10px] font-bold text-alert-foreground">
          {total}
        </span>
      )}
    </button>
  );

  const rows = (
    <div className="divide-y divide-white/5">
      <SafetyRow label="Unresolved approvals" count={counts.approvals} onClose={() => setOpen(false)} />
      <SafetyRow label="Failed tasks" count={counts.failedTasks} onClose={() => setOpen(false)} />
      <SafetyRow label="Recovery / rollback items" count={counts.rollbacks} onClose={() => setOpen(false)} />
    </div>
  );

  const footer = (
    <div className="px-3 py-2">
      <Link
        to="/safety"
        onClick={() => setOpen(false)}
        className="flex min-h-[44px] items-center justify-between rounded-md bg-white/5 px-3 py-2 text-xs font-medium text-gold hover:bg-white/10"
      >
        Open Safety Center <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );

  if (isMobile) {
    return (
      <>
        {trigger}
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[82dvh]">
            <DrawerHeader className="pb-2">
              <DrawerTitle>Action Center</DrawerTitle>
            </DrawerHeader>
            <div className="bot-scrollbar max-h-[70dvh] overflow-y-auto px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <div className="px-2 py-1">
                <p className="text-[11px] text-muted-foreground">Permanent safety layer — always reachable.</p>
              </div>
              {rows}
              {footer}
            </div>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  return (
    <div className="relative" ref={ref}>
      {trigger}
      {open && (
        <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] bot-card overflow-hidden">
          <div className="border-b border-border px-4 py-3">
            <p className="font-display text-sm font-semibold">Action Center</p>
            <p className="text-[11px] text-muted-foreground">Permanent safety layer — always reachable.</p>
          </div>
          {rows}
          {footer}
        </div>
      )}
    </div>
  );
}

function SafetyRow({ label, count, onClose }) {
  return (
    <Link to="/safety" onClick={onClose} className="flex min-h-[44px] items-center justify-between px-4 py-3 text-left hover:bg-white/5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn("text-sm font-semibold", count > 0 ? "text-alert" : "text-foreground")}>{count}</span>
    </Link>
  );
}