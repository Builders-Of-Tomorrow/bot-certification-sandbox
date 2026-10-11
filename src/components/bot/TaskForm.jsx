import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "@/components/ui/responsive-select";

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" }
];
const STATUSES = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" }
];

export default function TaskForm(/** @type {any} */ { initial, missions, aiTasks, onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState(
    initial || { title: "", description: "", priority: "medium", status: "todo", due_date: "", mission_id: "", ai_task_id: "" }
  );
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSubmit({ ...form, mission_id: form.mission_id || undefined, ai_task_id: form.ai_task_id || undefined, due_date: form.due_date || undefined });
  };

  const missionOptions = [{ value: "none", label: "None" }, ...(missions || []).map((m) => ({ value: m.id, label: m.name }))];
  const aiTaskOptions = [{ value: "none", label: "None" }, ...(aiTasks || []).map((t) => ({ value: t.id, label: t.title }))];

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="task-title">Title</Label>
        <Input id="task-title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="What needs to get done?" autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="task-desc">Description</Label>
        <Textarea id="task-desc" value={form.description || ""} onChange={(e) => set("description", e.target.value)} rows={2} placeholder="Optional details" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Priority</Label>
          <ResponsiveSelect value={form.priority} onChange={(v) => set("priority", v)} options={PRIORITIES} title="Priority" />
        </div>
        <div className="space-y-1.5">
          <Label>Status</Label>
          <ResponsiveSelect value={form.status} onChange={(v) => set("status", v)} options={STATUSES} title="Status" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="task-due">Due date</Label>
          <Input id="task-due" type="date" value={form.due_date || ""} onChange={(e) => set("due_date", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Linked mission</Label>
          <ResponsiveSelect
            value={form.mission_id || "none"}
            onChange={(v) => set("mission_id", v === "none" ? "" : v)}
            options={missionOptions}
            title="Linked mission"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Linked AI task</Label>
        <ResponsiveSelect
          value={form.ai_task_id || "none"}
          onChange={(v) => set("ai_task_id", v === "none" ? "" : v)}
          options={aiTaskOptions}
          title="Linked AI task"
        />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>Cancel</Button>
        <Button type="submit" disabled={submitting}>{submitting ? "Saving…" : initial ? "Save changes" : "Add task"}</Button>
      </div>
    </form>
  );
}