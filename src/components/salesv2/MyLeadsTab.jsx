import React from "react";
import { BriefcaseBusiness } from "lucide-react";
import LeadCard from "./LeadCard";
import FilterBar from "./FilterBar";

export default function MyLeadsTab({
  leads,
  search, setSearch,
  stageFilter, setStageFilter,
  priorityFilter, setPriorityFilter,
  followUpDue, setFollowUpDue,
  onSelectLead,
}) {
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
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {leads.map((lead) => (
            <LeadCard key={lead.id} lead={lead} onClick={() => onSelectLead(lead.id)} />
          ))}
        </div>
      )}
    </div>
  );
}