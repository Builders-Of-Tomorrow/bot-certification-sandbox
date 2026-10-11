import React from "react";
import { BriefcaseBusiness } from "lucide-react";
import LeadCard from "./LeadCard";
import FilterBar from "./FilterBar";
import { SALES_V2_MAIN_STAGES, SALES_V2_SIDE_STAGES, salesV2StageLabel } from "@/lib/salesV2";

const ALL_STAGES = [...SALES_V2_MAIN_STAGES, ...SALES_V2_SIDE_STAGES];

export default function PipelineTab({
  leads,
  search, setSearch,
  stageFilter, setStageFilter,
  priorityFilter, setPriorityFilter,
  followUpDue, setFollowUpDue,
  onSelectLead,
}) {
  const groups = ALL_STAGES
    .map((s) => ({ stage: s, leads: leads.filter((l) => l.stage === s) }))
    .filter((g) => g.leads.length > 0);

  return (
    <div className="space-y-4">
      <FilterBar
        search={search} setSearch={setSearch}
        stageFilter={stageFilter} setStageFilter={setStageFilter}
        priorityFilter={priorityFilter} setPriorityFilter={setPriorityFilter}
        followUpDue={followUpDue} setFollowUpDue={setFollowUpDue}
      />
      {leads.length === 0 ? (
        <div className="bot-card p-8 text-center">
          <BriefcaseBusiness className="mx-auto h-8 w-8 text-gold" aria-hidden="true" />
          <h2 className="mt-3 font-semibold">No leads found</h2>
          <p className="mt-1 text-sm text-muted-foreground">Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(({ stage, leads: stageLeads }) => (
            <section key={stage}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold">
                {salesV2StageLabel(stage)} · {stageLeads.length}
              </h2>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {stageLeads.map((lead) => (
                  <LeadCard key={lead.id} lead={lead} onClick={() => onSelectLead(lead.id)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}