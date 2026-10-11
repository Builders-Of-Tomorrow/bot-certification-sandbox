import React from "react";
import { Phone, Calendar } from "lucide-react";
import { salesV2StageLabel } from "@/lib/salesV2";
import { localDateStr } from "@/lib/salesV2Today";
import { cn } from "@/lib/utils";

const PRIORITY_TONE = {
  high: "text-red-400",
  medium: "text-amber-400",
  low: "text-sky-400",
  unscored: "text-muted-foreground",
};

export default function LeadCard({ lead, onClick }) {
  const today = localDateStr();
  const overdue =
    lead.next_follow_up &&
    lead.next_follow_up <= today &&
    !["won", "lost"].includes(lead.stage);

  return (
    <button
      type="button"
      onClick={onClick}
      className="bot-card w-full p-4 text-left transition-colors hover:border-gold/40"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-foreground">{lead.business_name}</p>
        <span className={cn("shrink-0 text-xs font-medium capitalize", PRIORITY_TONE[lead.priority || "unscored"])}>
          {lead.priority || "unscored"}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{lead.contact_name || "No contact"}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded border border-border px-1.5 py-0.5 text-gold">
          {salesV2StageLabel(lead.stage)}
        </span>
        {lead.phone && (
          <span className="flex items-center gap-1 text-muted-foreground">
            <Phone className="h-3 w-3" aria-hidden="true" /> {lead.phone}
          </span>
        )}
        {overdue && (
          <span className="flex items-center gap-1 text-red-400">
            <Calendar className="h-3 w-3" aria-hidden="true" /> Due {lead.next_follow_up}
          </span>
        )}
      </div>
    </button>
  );
}