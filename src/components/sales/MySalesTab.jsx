import React from "react";
import { Trophy } from "lucide-react";
import { wonLeads, fmtDate, money } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// Closed-won leads attributed to the closer.
export default function MySalesTab({ leads, onSelectLead }) {
  const won = wonLeads(leads);
  if (won.length === 0) {
    return (
      <SalesEmptyState
        icon={Trophy}
        title="No sales closed yet"
        description="Leads you move to 'won' will appear here with their value and close date."
      />
    );
  }
  const total = won.reduce((sum, l) => sum + Number(l.estimated_value || 0), 0);
  return (
    <div className="space-y-3">
      <div className="bot-card p-3">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total closed value</p>
        <p className="font-display text-2xl font-bold text-gold">{money(total)}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{won.length} deal{won.length === 1 ? "" : "s"}</p>
      </div>
      <div className="space-y-2">
        {won.map((l) => (
          <button key={l.id} onClick={() => onSelectLead(l.id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium">{l.business_name}</span>
              {Number(l.estimated_value || 0) > 0 && <span className="shrink-0 text-[11px] text-gold">{money(l.estimated_value)}</span>}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.contact_name} · won {fmtDate(l.won_date)}</p>
          </button>
        ))}
      </div>
    </div>
  );
}