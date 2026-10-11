import React from "react";
import { CalendarClock, Video, Users, CheckCircle2 } from "lucide-react";
import { followupsDue, demosToday, activeLeads, fmtDate, stageLabel } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// Today's priorities: follow-ups due, demos today, active pipeline.
export default function MyDayTab({ leads, onSelectLead }) {
  const due = followupsDue(leads);
  const demos = demosToday(leads);
  const active = activeLeads(leads);

  const stats = [
    { label: "Follow-ups due", value: due.length, icon: CalendarClock, tone: due.length ? "gold" : "muted" },
    { label: "Demos today", value: demos.length, icon: Video, tone: demos.length ? "gold" : "muted" },
    { label: "Active leads", value: active.length, icon: Users, tone: "muted" },
  ];

  const hasWork = due.length > 0 || demos.length > 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="bot-card p-3">
            <s.icon className="mb-1 h-4 w-4 text-gold" />
            <p className="font-display text-xl font-bold">{s.value}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {!hasWork && (
        <SalesEmptyState
          icon={CheckCircle2}
          title="You're all caught up"
          description="No follow-ups or demos due today. When your admin assigns leads with upcoming follow-ups, they'll appear here."
        />
      )}

      {due.length > 0 && (
        <section>
          <h2 className="mb-2 font-heading text-sm font-semibold text-gold">Follow-ups due</h2>
          <div className="space-y-2">
            {due.map((l) => (
              <button key={l.id} onClick={() => onSelectLead(l.id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{l.business_name}</span>
                  <span className="shrink-0 text-[11px] text-alert">{fmtDate(l.next_follow_up)}</span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.contact_name} · {stageLabel(l.status)}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {demos.length > 0 && (
        <section>
          <h2 className="mb-2 font-heading text-sm font-semibold text-gold">Demos today</h2>
          <div className="space-y-2">
            {demos.map((l) => (
              <button key={l.id} onClick={() => onSelectLead(l.id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{l.business_name}</span>
                  <span className="shrink-0 text-[11px] text-gold">{l.demo_status}</span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.contact_name} · {l.email || l.phone}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}