import React from "react";
import StatusBadge from "@/components/bot/StatusBadge";
import { Check, Pencil, Trash2, Link2, Calendar, Loader2, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

const PRIORITY_TONE = { low: "green", medium: "amber", high: "red", urgent: "red" };

export default function TaskItem(/** @type {any} */ { task, mission, aiTask, onToggle, onEdit, onDelete, pending, error, onRetry }) {
  const done = task.status === "done";
  const overdue =
    task.due_date && !done && new Date(task.due_date) < new Date(new Date().toDateString());

  return (
    <div className={cn("bot-card p-4 animate-fade-in", done && "opacity-60")}>
      <div className="flex items-start gap-3">
        <button
          onClick={onToggle}
          disabled={pending}
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors disabled:opacity-60",
            done ? "border-gold bg-gold text-black" : "border-white/20 hover:border-gold/60"
          )}
          aria-label={done ? "Mark as to-do" : "Mark as done"}
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : done ? <Check className="h-3.5 w-3.5" /> : null}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className={cn("font-heading text-sm font-medium tracking-tight", done && "line-through text-muted-foreground")}>
              {task.title}
            </p>
            <StatusBadge tone={PRIORITY_TONE[task.priority]}>{task.priority}</StatusBadge>
            {task.status === "in_progress" && <StatusBadge tone="blue">in progress</StatusBadge>}
          </div>
          {task.description && <p className="mt-1 text-xs text-muted-foreground">{task.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            {task.due_date && (
              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5", overdue ? "border-red-500/30 bg-red-500/10 text-red-300" : "border-white/10 text-muted-foreground")}>
                <Calendar className="h-3 w-3" />
                {new Date(task.due_date).toLocaleDateString()}
                {overdue && " · overdue"}
              </span>
            )}
            {mission && (
              <span className="inline-flex items-center gap-1 rounded-full border border-gold/20 bg-gold/5 px-2 py-0.5 text-gold/80">
                <Link2 className="h-3 w-3" /> {mission.name}
              </span>
            )}
            {aiTask && (
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/20 bg-violet-500/5 px-2 py-0.5 text-violet-300/80">
                <Link2 className="h-3 w-3" /> {aiTask.title}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button onClick={onEdit} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground" aria-label="Edit">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button onClick={onDelete} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-300" aria-label="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {error && (
        <div role="alert" className="mt-2 flex items-center gap-2 rounded-md border border-red-500/30 bg-red-500/5 px-2 py-1.5 text-xs text-red-300">
          <span className="min-w-0 flex-1 truncate">{error}</span>
          <button onClick={onRetry} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-red-200 hover:bg-red-500/10" aria-label="Retry update">
            <RotateCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}
    </div>
  );
}