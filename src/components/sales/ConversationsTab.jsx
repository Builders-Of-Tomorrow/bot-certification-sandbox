import React from "react";
import { MessageSquare } from "lucide-react";
import { fmtDateTime } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

const OUTCOME_LABEL = {
  no_answer: "No answer",
  voicemail: "Voicemail",
  conversation_had: "Conversation",
  successful_commitment: "Commitment",
  not_interested: "Not interested",
  follow_up_scheduled: "Follow-up scheduled",
};

// Conversation history for the closer's leads.
export default function ConversationsTab({ conversations, leads, onSelectLead }) {
  if (!conversations || conversations.length === 0) {
    return (
      <SalesEmptyState
        icon={MessageSquare}
        title="No conversations recorded yet"
        description="Open a lead and record a call, email, or meeting to build your conversation history."
      />
    );
  }
  const leadName = (id) => leads.find((l) => l.id === id)?.business_name || "Lead";
  return (
    <div className="space-y-2">
      {conversations.map((c) => (
        <button key={c.id} onClick={() => onSelectLead(c.lead_id)} className="bot-card w-full p-3 text-left transition-colors hover:border-gold/40">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">{leadName(c.lead_id)}</span>
            <span className="shrink-0 text-[11px] text-muted-foreground">{fmtDateTime(c.occurred_at)}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{c.summary || "—"}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
            <span className="rounded border border-gold/30 px-1.5 py-0.5 uppercase text-gold">{OUTCOME_LABEL[c.outcome] || c.outcome}</span>
            {c.commitment_type && c.commitment_type !== "general" && <span className="rounded border border-border px-1.5 py-0.5 text-muted-foreground">{c.commitment_type}</span>}
          </div>
        </button>
      ))}
    </div>
  );
}