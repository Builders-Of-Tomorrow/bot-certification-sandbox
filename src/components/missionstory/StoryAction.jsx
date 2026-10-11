import React from "react";
import StatusBadge from "@/components/bot/StatusBadge";
import { isExecutionAuditLog } from "@/lib/missionStory";
import { CheckCircle, Pause } from "lucide-react";

// Step 5: Live Action
// Only shows when the existing execution records prove an action happened.
export default function StoryAction({ mission, auditLogs, tasks }) {
  if (!mission) return null;

  const execLogs = (auditLogs || []).filter(isExecutionAuditLog);
  const doneTasks = (tasks || []).filter((t) => t.status === "done");
  const hasExecuted = execLogs.length > 0 || doneTasks.length > 0;
  const isRunning = ["running", "monitoring"].includes(mission.status);
  const isCompleted = ["completed", "partially_successful"].includes(mission.status);
  const isPending = ["proposed", "planning", "awaiting_approval", "approved"].includes(mission.status);

  // No action taken yet
  if (!hasExecuted && !isRunning && !isCompleted) {
    let message = "BOT has not taken action yet.";
    let detail = "";
    if (mission.status === "awaiting_approval") {
      message = "BOT is waiting for your approval.";
      detail = "This mission needs your approval before BOT can take action.";
    } else if (mission.status === "approved" || mission.status === "planning") {
      message = "BOT is preparing to act.";
      detail = "The mission is approved and BOT is getting ready to execute.";
    } else if (mission.status === "proposed") {
      message = "BOT has proposed this mission.";
      detail = "It hasn't been approved or started yet.";
    } else {
      detail = "No external action has been taken for this mission.";
    }

    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <div className="flex items-start gap-2">
          <Pause className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">{message}</p>
            {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}
          </div>
        </div>
      </div>
    );
  }

  // Action was taken — show the evidence
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-4">
        <div className="flex items-start gap-2">
          <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div>
            <p className="text-sm font-medium text-foreground">BOT took action</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {mission.status === "completed" ? "The mission was completed." :
               mission.status === "partially_successful" ? "The mission was partially completed." :
               "The mission is currently running."}
            </p>
          </div>
        </div>
      </div>

      {/* Execution evidence */}
      {execLogs.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Actions Performed</p>
          {execLogs.slice(0, 5).map((log, i) => (
            <div key={log.id || i} className="rounded-lg border border-white/10 bg-white/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-foreground">{log.action?.replace(/_/g, " ") || "action"}</p>
                <span className="text-xs text-muted-foreground shrink-0">
                  {log.event_at ? new Date(log.event_at).toLocaleDateString() : log.created_date ? new Date(log.created_date).toLocaleDateString() : ""}
                </span>
              </div>
              {log.input_summary && <p className="mt-1 text-xs text-muted-foreground">{log.input_summary}</p>}
              {log.result && <p className="mt-0.5 text-xs text-emerald-300">Result: {log.result}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Approval status */}
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={mission.status === "completed" ? "green" : mission.status === "partially_successful" ? "amber" : "gold"}>
          {mission.status?.replace(/_/g, " ")}
        </StatusBadge>
        {mission.approval_required && <StatusBadge tone="amber">approval controlled</StatusBadge>}
      </div>
    </div>
  );
}