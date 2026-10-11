import React from "react";
import { fmtDateTime, stageLabel } from "@/lib/salesHelpers";

// Activity timeline + audit trails for a lead. Conversations come from
// getLeadActivity, which strips private `notes`/`transcript` from any
// conversation the current closer did not record — so the "Private note"
// line below only ever renders for the creator. assignment_history and
// stage_history are returned in full so a newly assigned closer sees the
// full ownership and stage progression.
export default function LeadActivityHistory({ conversations, assignmentHistory, stageHistory }) {
  const hasConv = conversations && conversations.length > 0;
  const hasStage = stageHistory && stageHistory.length > 0;
  const hasAssign = assignmentHistory && assignmentHistory.length > 0;

  if (!hasConv && !hasStage && !hasAssign) {
    return <p className="text-xs text-muted-foreground">No activity recorded yet.</p>;
  }

  return (
    <div className="space-y-4">
      {hasConv && (
        <div className="space-y-2">
          <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">Activity timeline</h3>
          {conversations.map((c) => (
            <div key={c.id} className="rounded-md border border-border p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase text-gold">{stageLabel(c.outcome)}</span>
                <span className="text-[11px] text-muted-foreground">{fmtDateTime(c.occurred_at)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{c.summary || "—"}</p>
              {c.person_spoken_with && <p className="mt-0.5 text-[11px] text-muted-foreground">Spoke with: {c.person_spoken_with}</p>}
              {c.next_step && <p className="mt-0.5 text-[11px] text-gold">Next: {c.next_step}</p>}
              {c.notes && (
                <p className="mt-1 rounded bg-gold/5 p-1.5 text-[11px] text-muted-foreground">Private note: {c.notes}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {hasStage && (
        <div className="space-y-2">
          <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">Stage changes</h3>
          {stageHistory.map((s, i) => (
            <div key={i} className="rounded-md border border-border p-2 text-xs">
              <span className="text-muted-foreground">{stageLabel(s.from_stage) || "—"} → </span>
              <span className="text-gold">{stageLabel(s.to_stage)}</span>
              <span className="ml-2 text-[11px] text-muted-foreground">{fmtDateTime(s.at)} · {s.by_name}</span>
            </div>
          ))}
        </div>
      )}

      {hasAssign && (
        <div className="space-y-2">
          <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">Assignments</h3>
          {assignmentHistory.map((a, i) => (
            <div key={i} className="rounded-md border border-border p-2 text-xs text-muted-foreground">
              {fmtDateTime(a.at)} · by {a.by_name}
              {a.reason && <span> — {a.reason}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}