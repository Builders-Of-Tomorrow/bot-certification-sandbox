import React from "react";
import { CalendarClock } from "lucide-react";
import { followupsDue, fmtDate, stageLabel, money, todayStr } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// Leads with scheduled follow-ups, sorted by due date. Overdue highlighted.
export default function FollowupsTab({ leads, onSelectLead }) {
  const due = followupsDue(leads);
  if (due.length === 0) {
    return (
      <SalesEmptyState
        icon={CalendarClock}
        title="No follow-ups scheduled"
        description="When you set a next follow-up date on a lead, it will show up here so nothing slips."
      />
    );
  }
  const today = todayStr();
  return (
    <div className="space-y-2">
      {due.map((l) => {
        const overdue = l.next_follow_up < today;
        return (
          <button key={l.id} onClick={() => onSelectLead(l.id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium">{l.business_name}</span>
              <span className={`shrink-0 text-[11px] ${overdue ? "text-alert" : "text-gold"}`}>
                {overdue ? "Overdue · " : ""}{fmtDate(l.next_follow_up)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.contact_name} · {stageLabel(l.status)}</p>
            {Number(l.estimated_value || 0) > 0 && <p className="mt-0.5 text-[11px] text-gold">{money(l.estimated_value)}</p>}
          </button>
        );
      })}
    </div>
  );
}