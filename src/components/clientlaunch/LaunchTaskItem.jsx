import React from "react";
import { Button } from "@/components/ui/button";
import { STATUS_OPTIONS } from "@/components/clientlaunch/LaunchTaskForm";
import { Edit, Trash2, ChevronUp, ChevronDown, Calendar, User, ArrowRight, Clock, AlertCircle, Lock } from "lucide-react";

function todayStr() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

const STATUS_STYLES = {
  not_started: "text-muted-foreground border-muted-foreground/40 bg-muted/10",
  waiting_on_client: "text-gold border-gold/40 bg-gold/10",
  in_progress: "text-blue-400 border-blue-400/40 bg-blue-400/10",
  ready_to_test: "text-purple-400 border-purple-400/40 bg-purple-400/10",
  passed: "text-success border-success/40 bg-success/10",
  blocked: "text-alert border-alert/40 bg-alert/10",
};

const statusLabel = (val) => STATUS_OPTIONS.find((s) => s.value === val)?.label || val;

export default function LaunchTaskItem({ task, onEdit, onDelete, onMoveUp, onMoveDown, canMoveUp, canMoveDown }) {
  const today = todayStr();
  const isOverdue = task.due_date && task.due_date < today && task.status !== "passed";
  const isNextActionable = ["not_started", "in_progress", "ready_to_test", "waiting_on_client"].includes(task.status) && task.next_action;

  const dueDate = task.due_date
    ? new Date(task.due_date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : null;

  return (
    <div className={`rounded-md border p-3 ${isOverdue ? "border-alert/50 bg-alert/5" : isNextActionable ? "border-gold/40 bg-gold/5" : "border-border bg-card/50"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-foreground">{task.title}</h4>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[task.status] || ""}`}>
              {statusLabel(task.status)}
            </span>
            {isOverdue && (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-alert">
                <Clock className="h-3 w-3" /> Overdue
              </span>
            )}
          </div>
          {task.assigned_owner && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <User className="h-3 w-3" /> {task.assigned_owner}
            </p>
          )}
        </div>
      </div>

      {task.description && (
        <p className="mt-2 text-xs text-muted-foreground">{task.description}</p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {dueDate && (
          <span className={`flex items-center gap-1 ${isOverdue ? "text-alert" : "text-muted-foreground"}`}>
            <Calendar className="h-3 w-3" /> {dueDate}
          </span>
        )}
        {task.next_action && (
          <span className="flex items-center gap-1 text-gold">
            <ArrowRight className="h-3 w-3" /> {task.next_action}
            {task.next_action_owner && <span className="text-muted-foreground">· {task.next_action_owner}</span>}
          </span>
        )}
      </div>

      {task.required_access && (
        <p className="mt-1.5 flex items-start gap-1 text-xs text-muted-foreground">
          <Lock className="mt-0.5 h-3 w-3 shrink-0" /> {task.required_access}
        </p>
      )}

      {task.status === "waiting_on_client" && task.waiting_dependency && (
        <p className="mt-1.5 flex items-start gap-1 text-xs text-gold">
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" /> Waiting on: {task.waiting_dependency}
        </p>
      )}

      {task.status === "blocked" && task.blocked_reason && (
        <p className="mt-1.5 flex items-start gap-1 text-xs text-alert">
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" /> Blocked: {task.blocked_reason}
        </p>
      )}

      {task.notes && (
        <p className="mt-1.5 text-xs text-muted-foreground">{task.notes}</p>
      )}

      <div className="mt-2.5 flex items-center gap-1">
        <Button size="sm" variant="ghost" onClick={onEdit} className="h-7 px-2 text-xs">
          <Edit className="h-3.5 w-3.5" /> Edit
        </Button>
        <Button size="sm" variant="ghost" onClick={onMoveUp} disabled={!canMoveUp} className="h-7 px-2 text-xs">
          <ChevronUp className="h-3.5 w-3.5" />
        </Button>
        <Button size="sm" variant="ghost" onClick={onMoveDown} disabled={!canMoveDown} className="h-7 px-2 text-xs">
          <ChevronDown className="h-3.5 w-3.5" />
        </Button>
        <Button size="sm" variant="ghost" onClick={onDelete} className="h-7 px-2 text-xs text-alert hover:text-alert">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}