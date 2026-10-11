import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { Save, X } from "lucide-react";

export const STATUS_OPTIONS = [
  { value: "not_started", label: "Not Started" },
  { value: "waiting_on_client", label: "Waiting on Client" },
  { value: "in_progress", label: "In Progress" },
  { value: "ready_to_test", label: "Ready to Test" },
  { value: "passed", label: "Passed" },
  { value: "blocked", label: "Blocked" },
];

export default function LaunchTaskForm({ initial, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    title: initial?.title || "",
    description: initial?.description || "",
    assigned_owner: initial?.assigned_owner || "",
    status: initial?.status || "not_started",
    due_date: initial?.due_date || "",
    required_access: initial?.required_access || "",
    next_action: initial?.next_action || "",
    next_action_owner: initial?.next_action_owner || "",
    notes: initial?.notes || "",
    waiting_dependency: initial?.waiting_dependency || "",
    blocked_reason: initial?.blocked_reason || "",
  });
  const [validationError, setValidationError] = useState(null);

  const set = (field) => (e) => {
    const val = e?.target?.value;
    setForm((f) => ({ ...f, [field]: val }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError(null);

    if (!form.title.trim()) {
      setValidationError("Title is required.");
      return;
    }
    if (form.status === "waiting_on_client" && !form.waiting_dependency.trim()) {
      setValidationError("A stated dependency is required when status is Waiting on Client.");
      return;
    }
    if (form.status === "blocked" && !form.blocked_reason.trim()) {
      setValidationError("A reason is required when status is Blocked.");
      return;
    }

    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-md border border-border bg-card/50 p-4">
      <div>
        <Label htmlFor="lt-title">Title</Label>
        <Input id="lt-title" value={form.title} onChange={set("title")} placeholder="What needs to be done" className="mt-1.5" />
      </div>

      <div>
        <Label htmlFor="lt-desc">Description</Label>
        <Textarea id="lt-desc" value={form.description} onChange={set("description")} placeholder="Additional context" className="mt-1.5" rows={2} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="lt-owner">Assigned Owner</Label>
          <Input id="lt-owner" value={form.assigned_owner} onChange={set("assigned_owner")} placeholder="Who owns this task" className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="lt-due">Due Date</Label>
          <Input id="lt-due" type="date" value={form.due_date} onChange={set("due_date")} className="mt-1.5" />
        </div>
      </div>

      <div>
        <Label htmlFor="lt-status">Status</Label>
        <ResponsiveSelect
          id="lt-status"
          value={form.status}
          onChange={(v) => setForm((f) => ({ ...f, status: v }))}
          options={STATUS_OPTIONS}
          title="Status"
          className="mt-1.5"
        />
        <p className="mt-1.5 text-xs text-muted-foreground">Passed requires the latest linked test to have evidence and admin approval.</p>
      </div>

      <div>
        <Label htmlFor="lt-access">Required Client Access or Information</Label>
        <Textarea id="lt-access" value={form.required_access} onChange={set("required_access")} placeholder="What access or info is needed from the client" className="mt-1.5" rows={2} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="lt-next">Next Action</Label>
          <Input id="lt-next" value={form.next_action} onChange={set("next_action")} placeholder="Immediate next step" className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="lt-next-owner">Next Action Owner</Label>
          <Input id="lt-next-owner" value={form.next_action_owner} onChange={set("next_action_owner")} placeholder="Who does it" className="mt-1.5" />
        </div>
      </div>

      {form.status === "waiting_on_client" && (
        <div>
          <Label htmlFor="lt-wait">What We're Waiting On *</Label>
          <Textarea id="lt-wait" value={form.waiting_dependency} onChange={set("waiting_dependency")} placeholder="State the dependency — what is the client providing?" className="mt-1.5" rows={2} />
        </div>
      )}

      {form.status === "blocked" && (
        <div>
          <Label htmlFor="lt-blocked">Blocker Reason *</Label>
          <Textarea id="lt-blocked" value={form.blocked_reason} onChange={set("blocked_reason")} placeholder="State the reason this task is blocked" className="mt-1.5" rows={2} />
        </div>
      )}

      <div>
        <Label htmlFor="lt-notes">Notes</Label>
        <Textarea id="lt-notes" value={form.notes} onChange={set("notes")} placeholder="Any additional notes" className="mt-1.5" rows={2} />
      </div>

      {validationError && (
        <p role="alert" className="text-xs text-alert">{validationError}</p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          <X className="h-4 w-4" /> Cancel
        </Button>
        <Button type="submit" size="sm" disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Task"}
        </Button>
      </div>
    </form>
  );
}