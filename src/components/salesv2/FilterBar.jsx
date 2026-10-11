import React from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SALES_V2_MAIN_STAGES, SALES_V2_SIDE_STAGES, salesV2StageLabel } from "@/lib/salesV2";

const ALL_STAGES = [...SALES_V2_MAIN_STAGES, ...SALES_V2_SIDE_STAGES];
const PRIORITIES = ["high", "medium", "low", "unscored"];

export default function FilterBar({
  search, setSearch,
  stageFilter, setStageFilter,
  priorityFilter, setPriorityFilter,
  followUpDue, setFollowUpDue,
}) {
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search business, contact, phone"
          className="pl-10 pr-9"
          aria-label="Search leads"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip active={stageFilter === "all"} onClick={() => setStageFilter("all")}>All stages</Chip>
        {ALL_STAGES.map((s) => (
          <Chip
            key={s}
            active={stageFilter === s}
            onClick={() => setStageFilter(stageFilter === s ? "all" : s)}
          >
            {salesV2StageLabel(s)}
          </Chip>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip active={priorityFilter === "all"} onClick={() => setPriorityFilter("all")}>All priorities</Chip>
        {PRIORITIES.map((p) => (
          <Chip
            key={p}
            active={priorityFilter === p}
            onClick={() => setPriorityFilter(priorityFilter === p ? "all" : p)}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </Chip>
        ))}
        <Chip active={followUpDue} onClick={() => setFollowUpDue(!followUpDue)}>
          Follow-up due
        </Chip>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-[32px] rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "border-gold bg-gold/15 text-gold"
          : "border-border bg-transparent text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}