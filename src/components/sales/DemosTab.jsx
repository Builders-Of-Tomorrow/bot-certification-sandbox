import React from "react";
import { Video } from "lucide-react";
import { demoLeads, fmtDateTime } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// Leads with booked or completed demos.
export default function DemosTab({ leads, onSelectLead }) {
  const demos = demoLeads(leads);
  if (demos.length === 0) {
    return (
      <SalesEmptyState
        icon={Video}
        title="No demos scheduled"
        description="Leads with a booked or completed demo will appear here with their demo time."
      />
    );
  }
  return (
    <div className="space-y-2">
      {demos.map((l) => (
        <button key={l.id} onClick={() => onSelectLead(l.id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">{l.business_name}</span>
            <span className="shrink-0 rounded border border-gold/30 px-1.5 py-0.5 text-[10px] uppercase text-gold">{l.demo_status}</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.contact_name} · {l.email || l.phone}</p>
          {l.demo_at && <p className="mt-0.5 text-[11px] text-gold">{fmtDateTime(l.demo_at)}</p>}
        </button>
      ))}
    </div>
  );
}