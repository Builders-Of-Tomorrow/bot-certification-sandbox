import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, ListChecks, AlertCircle, Clock, ArrowRight, Sparkles } from "lucide-react";
import LaunchTaskItem from "@/components/clientlaunch/LaunchTaskItem";
import LaunchTaskForm from "@/components/clientlaunch/LaunchTaskForm";

function todayStr() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

export default function LaunchTaskChecklist({ launch, businessProfileId }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [addingNew, setAddingNew] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [applyingTemplate, setApplyingTemplate] = useState(false);

  const loadTasks = useCallback(async () => {
    if (!launch?.id) return;
    setLoading(true);
    setError(null);
    try {
      const records = await base44.entities.LaunchTask.filter({ launch_id: launch.id }, "order", 100);
      setTasks(records || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [launch?.id]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const callSave = async (payload) => {
    return base44.functions.invoke("saveLaunchTask", { ...payload, business_profile_id: businessProfileId });
  };

  const handleSave = async (formData, taskId = null) => {
    setSaving(true);
    setError(null);
    try {
      const action = taskId ? "update" : "create";
      const payload = taskId
        ? { action, task_id: taskId, fields: formData }
        : { action, fields: { ...formData, launch_id: launch.id } };
      await callSave(payload);
      await loadTasks();
      setAddingNew(false);
      setEditingId(null);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (taskId) => {
    if (!window.confirm("Delete this task?")) return;
    setSaving(true);
    setError(null);
    try {
      await callSave({ action: "delete", task_id: taskId });
      await loadTasks();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (index, direction) => {
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= tasks.length) return;
    const a = tasks[index];
    const b = tasks[swapIndex];
    const newOrderA = b.order;
    const newOrderB = a.order;
    setSaving(true);
    setError(null);
    try {
      await callSave({
        action: "reorder",
        order_updates: [
          { id: a.id, order: newOrderA },
          { id: b.id, order: newOrderB },
        ],
      });
      await loadTasks();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleApplyTemplate = async () => {
    setApplyingTemplate(true);
    setError(null);
    try {
      await base44.functions.invoke("applyLaunchTaskTemplate", {
        business_profile_id: businessProfileId,
        launch_id: launch.id,
      });
      await loadTasks();
    } catch (err) {
      setError(err);
    } finally {
      setApplyingTemplate(false);
    }
  };

  // Summary: overdue and next-actionable
  const today = todayStr();
  const overdueTasks = tasks.filter((t) => t.due_date && t.due_date < today && t.status !== "passed");
  const nextActionable = tasks.find(
    (t) => ["not_started", "in_progress", "ready_to_test", "waiting_on_client"].includes(t.status) && t.next_action
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-heading text-sm font-semibold">
          <ListChecks className="h-4 w-4 text-gold" /> Launch Task Checklist
        </h3>
        <Button size="sm" variant="outline" onClick={() => setAddingNew(true)} disabled={addingNew || saving}>
          <Plus className="h-4 w-4" /> Add Task
        </Button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-alert/40 bg-alert/10 p-2.5 text-xs text-alert">
          <AlertCircle className="h-4 w-4 shrink-0" /> Could not save the task. Try again.
        </div>
      )}

      {/* Mobile-prominent summary: overdue + next action */}
      {(overdueTasks.length > 0 || nextActionable) && (
        <div className="space-y-2 rounded-md border border-gold/30 bg-gold/5 p-3">
          {overdueTasks.length > 0 && (
            <div className="flex items-center gap-2 text-sm font-semibold text-alert">
              <Clock className="h-4 w-4" />
              {overdueTasks.length} overdue {overdueTasks.length === 1 ? "task" : "tasks"}
            </div>
          )}
          {nextActionable && (
            <div className="flex items-start gap-2 text-sm text-foreground">
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <div className="min-w-0">
                <span className="font-semibold">Next:</span> {nextActionable.next_action}
                {nextActionable.next_action_owner && (
                  <span className="text-muted-foreground"> · {nextActionable.next_action_owner}</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty state with template option */}
      {tasks.length === 0 && !addingNew && (
        <div className="rounded-md border border-dashed border-border p-6 text-center">
          <p className="text-sm text-muted-foreground">No tasks yet. Start from a template or add your own.</p>
          <Button
            onClick={handleApplyTemplate}
            disabled={applyingTemplate || saving}
            variant="outline"
            className="mt-3"
          >
            <Sparkles className="h-4 w-4" />
            {applyingTemplate ? "Applying..." : "Apply Starting Template"}
          </Button>
        </div>
      )}

      {/* Task list */}
      {tasks.length > 0 && (
        <div className="space-y-2">
          {tasks.map((task, index) => (
            <div key={task.id}>
              {editingId === task.id ? (
                <LaunchTaskForm
                  initial={task}
                  onSave={(data) => handleSave(data, task.id)}
                  onCancel={() => setEditingId(null)}
                  saving={saving}
                />
              ) : (
                <LaunchTaskItem
                  task={task}
                  onEdit={() => setEditingId(task.id)}
                  onDelete={() => handleDelete(task.id)}
                  onMoveUp={() => handleReorder(index, "up")}
                  onMoveDown={() => handleReorder(index, "down")}
                  canMoveUp={index > 0}
                  canMoveDown={index < tasks.length - 1}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add new task form */}
      {addingNew && (
        <LaunchTaskForm
          initial={null}
          onSave={(data) => handleSave(data)}
          onCancel={() => setAddingNew(false)}
          saving={saving}
        />
      )}

      {/* Template button when tasks exist but none are template-generated */}
      {tasks.length > 0 && !tasks.some((t) => t.is_template) && !addingNew && (
        <Button
          onClick={handleApplyTemplate}
          disabled={applyingTemplate || saving}
          variant="ghost"
          size="sm"
          className="w-full"
        >
          <Sparkles className="h-4 w-4" />
          {applyingTemplate ? "Applying..." : "Apply Starting Template"}
        </Button>
      )}
    </div>
  );
}