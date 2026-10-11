import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Bell, AlertTriangle, ShieldAlert, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { computeNewNotifications } from "@/lib/taskLimits";
import { useClient } from "@/lib/ClientContext";
import ResponsiveHeaderPanel from "@/components/bot/ResponsiveHeaderPanel";
import { cn } from "@/lib/utils";

export default function NotificationsBell() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const navigate = useNavigate();
  const { selectedProfileId } = useClient();

  useEffect(() => {
    let active = true;
    if (!selectedProfileId) {
      setNotifications([]);
      setSyncing(false);
      return () => { active = false; };
    }

    setSyncing(true);
    (async () => {
      try {
        const [tasks, profiles, leads, existing] = await Promise.all([
          base44.entities.AITask.filter({ business_profile_id: selectedProfileId, is_sample: false }, "-created_date", 100),
          base44.entities.TrustProfile.filter({ business_profile_id: selectedProfileId, is_sample: false }, "-trust_score", 50),
          base44.entities.Lead.filter({ business_profile_id: selectedProfileId, is_sample: false }, "-created_date", 200),
          base44.entities.Notification.list("-created_date", 100)
        ]);

        const taskIds = new Set((tasks || []).map((task) => task.id));
        const leadIds = new Set((leads || []).map((lead) => lead.id));
        const inWorkspace = (notification) =>
          (notification.task_id && taskIds.has(notification.task_id)) ||
          (notification.lead_id && leadIds.has(notification.lead_id));

        const scopedExisting = (existing || []).filter(inWorkspace);
        const fresh = computeNewNotifications(tasks || [], profiles || [], scopedExisting);
        let all = scopedExisting;

        if (fresh.length) {
          await base44.entities.Notification.bulkCreate(fresh);
          const refreshed = (await base44.entities.Notification.list("-created_date", 100)) || [];
          all = refreshed.filter(inWorkspace);
        }

        if (active) setNotifications(all);
      } catch {
        if (active) setNotifications([]);
      } finally {
        if (active) setSyncing(false);
      }
    })();

    return () => { active = false; };
  }, [selectedProfileId]);



  const unread = notifications.filter((n) => !n.read);

  const markRead = async (n) => {
    if (n.read) return;
    await base44.entities.Notification.update(n.id, { read: true });
    setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
  };

  const openLead = async (n) => {
    await markRead(n);
    setOpen(false);
    if (n.lead_id) navigate(`/leads/${n.lead_id}`);
  };

  const markAllRead = async () => {
    const ids = unread.map((n) => n.id);
    if (!ids.length) return;
    await base44.entities.Notification.bulkUpdate(ids.map((id) => ({ id, read: true })));
    setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
  };

  const trigger = (
    <button
      type="button"
      className="bot-header-action relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 text-muted-foreground transition-colors hover:text-foreground"
      aria-label="Alerts"
    >
      <Bell className="h-4 w-4" />
      {unread.length > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-black">
          {unread.length}
        </span>
      )}
    </button>
  );

  const header = (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
      <p className="font-heading text-sm font-semibold">Recent alerts</p>
      {unread.length > 0 && (
        <button onClick={markAllRead} className="inline-flex min-h-[44px] items-center px-1 text-[11px] text-gold hover:underline">Mark all read</button>
      )}
    </div>
  );

  const list = notifications.length ? (
    notifications.map((n) => (
      <button
        key={n.id}
        onClick={() => (n.type === "pipeline_stage" ? openLead(n) : markRead(n))}
        className={cn(
          "flex w-full items-start gap-3 border-b border-white/5 px-4 py-3 text-left transition-colors hover:bg-white/5",
          !n.read && "bg-gold/5"
        )}
      >
        <div
          className={cn(
            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            n.type === "pipeline_stage"
              ? "bg-gold/15 text-gold"
              : n.severity === "critical"
              ? "bg-red-500/15 text-red-300"
              : "bg-amber-500/15 text-amber-300"
          )}
        >
          {n.type === "pipeline_stage" ? (
            <TrendingUp className="h-3.5 w-3.5" />
          ) : n.type === "risk_limit" ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" />
          )}
        </div>
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <p className="text-xs font-medium leading-snug">{n.title}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{n.message}</p>
        </div>
      </button>
    ))
  ) : (
    <div className="px-4 py-8 text-center text-xs text-muted-foreground">
      {syncing ? "Checking…" : "No notifications."}
    </div>
  );

  return (
    <ResponsiveHeaderPanel open={open} onOpenChange={setOpen} trigger={trigger} title="Notifications">
      {header}
      {list}
    </ResponsiveHeaderPanel>
  );
}
