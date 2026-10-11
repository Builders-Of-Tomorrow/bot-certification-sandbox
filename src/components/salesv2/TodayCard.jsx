import React from "react";
import { Phone, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

export default function TodayCard({ lead, lastConvSummary, overdue, onClick }) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "bot-card w-full cursor-pointer p-4 transition-colors hover:border-gold/40",
        overdue && "border-red-500/40"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{lead.business_name}</p>
          <p className="text-sm text-muted-foreground">{lead.contact_name || "No contact"}</p>
        </div>
        {overdue && (
          <span className="shrink-0 rounded border border-red-500/40 bg-red-500/10 px-1.5 py-0.5 text-xs text-red-300">
            Overdue
          </span>
        )}
      </div>
      {lead.next_task && (
        <p className="mt-2 text-sm text-foreground">{lead.next_task}</p>
      )}
      {lead.phone && (
        <a
          href={`tel:${lead.phone}`}
          onClick={(e) => e.stopPropagation()}
          className="mt-2 flex items-center gap-1.5 text-sm text-gold hover:underline"
        >
          <Phone className="h-4 w-4" aria-hidden="true" /> {lead.phone}
        </a>
      )}
      {lastConvSummary && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
          <MessageSquare className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{lastConvSummary}</span>
        </p>
      )}
    </div>
  );
}