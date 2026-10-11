import React from "react";
import { Users } from "lucide-react";
import { stageLabel, fmtDate, money } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// All leads assigned to the closer.
export default function LeadsTab({ leads, onSelectLead }) {
  if (!leads || leads.length === 0) {
    return (
      <SalesEmptyState
        icon={Users}
        title="No leads assigned yet"
        description="Ask your admin to assign leads to you. Leads you own will appear here."
      />
    );
  }
  return (
    <div className="space-y-2">
      {leads.map((l) => (
        <button key={l.id} onClick={() => onSelectLead(l.id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">{l.business_name}</span>
            <span className="shrink-0 rounded border border-gold/30 px-1.5 py-0.5 text-[10px] uppercase text-gold">{stageLabel(l.status)}</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.contact_name} · {l.email || l.phone || "no contact"}</p>
          <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
            {l.next_follow_up && <span>Follow-up: {fmtDate(l.next_follow_up)}</span>}
            {Number(l.estimated_value || 0) > 0 && <span className="text-gold">{money(l.estimated_value)}</span>}
          </div>
        </button>
      ))}
    </div>
  );
}