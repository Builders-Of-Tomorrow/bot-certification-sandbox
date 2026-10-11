import React from "react";
import { Filter } from "lucide-react";
import { groupByStage, stageLabel, fmtDate, money, PIPELINE_STAGES } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// Leads grouped by pipeline stage.
export default function PipelineTab({ leads, onSelectLead }) {
  if (!leads || leads.length === 0) {
    return (
      <SalesEmptyState
        icon={Filter}
        title="Your pipeline is empty"
        description="Leads assigned to you will be grouped by stage here."
      />
    );
  }
  const groups = groupByStage(leads);
  return (
    <div className="space-y-4">
      {PIPELINE_STAGES.filter((s) => groups[s].length > 0).map((s) => (
        <section key={s}>
          <h2 className="mb-2 flex items-center gap-2 font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {stageLabel(s)} <span className="rounded bg-gold/10 px-1.5 text-gold">{groups[s].length}</span>
          </h2>
          <div className="space-y-2">
            {groups[s].map((l) => (
              <button key={l.id} onClick={() => onSelectLead(l.id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{l.business_name}</span>
                  {Number(l.estimated_value || 0) > 0 && <span className="shrink-0 text-[11px] text-gold">{money(l.estimated_value)}</span>}
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.contact_name}{l.next_follow_up ? ` · follow-up ${fmtDate(l.next_follow_up)}` : ""}</p>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}