import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";

const newId = () => (crypto?.randomUUID?.() || `s${Date.now()}${Math.floor(Math.random() * 9999)}`);

export const DEFAULT_STEPS = () => [
  { id: newId(), label: "Submit a sample service request", description: "Send a test request through the customer-facing channel (form, booking, etc.).", expected_result: "Request is accepted without error and a confirmation is shown or sent.", required: true },
  { id: newId(), label: "Confirm the business receives it", description: "Check the business inbox/dashboard/CRM for the incoming request.", expected_result: "The request appears in the business system within the expected time.", required: true },
  { id: newId(), label: "Confirm the customer response", description: "Verify the customer receives the expected reply/confirmation from the business.", expected_result: "Customer receives a correct, timely response.", required: true },
  { id: newId(), label: "Confirm the request enters the correct pipeline", description: "Check the request is routed to the right pipeline stage/owner.", expected_result: "Request lands in the correct pipeline stage and is assignable.", required: true },
];

export const BOT_SALES_STEPS = () => [
  { id: newId(), label: "Choose a verified pilot lead", description: "Use an existing genuine BOT prospect with a known source. Do not create a fake prospect through Add prospect, because that form counts it as real.", expected_result: "The genuine lead appears once in the correct BOT workspace with its source recorded.", required: true },
  { id: newId(), label: "Record approved outreach", description: "Draft and approve a message, then record the actual contact only if it was sent.", expected_result: "The lead history distinguishes draft, approved, and sent activity with the correct date.", required: true },
  { id: newId(), label: "Schedule and verify follow-up", description: "Set a follow-up date and confirm it appears in the lead record and due list.", expected_result: "One follow-up appears for the correct lead and date without duplicates.", required: true },
  { id: newId(), label: "Record discovery and demo", description: "Add discovery notes and a demo booking or completion status.", expected_result: "The lead stage, notes, and demo status match the actions actually completed.", required: true },
  { id: newId(), label: "Verify sales proof", description: "Compare pipeline and report counts against the genuine lead and recorded activity.", expected_result: "Counts match actual records; no unverified revenue or BOT-sourced lead is claimed.", required: true },
];

export default function LaunchTestChecklistEditor({ checklist, launch, businessProfileId, onSaved, onCancel }) {
  const [title, setTitle] = useState(checklist?.title || "End-to-end test checklist");
  const [outcome, setOutcome] = useState(checklist?.outcome_being_tested || launch?.first_outcome || "");
  const [steps, setSteps] = useState(() => checklist?.steps?.length ? checklist.steps.map((s) => ({ ...s })) : DEFAULT_STEPS());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const updateStep = (id, key, value) => setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, [key]: value } : s)));
  const addStep = () => setSteps((prev) => [...prev, { id: newId(), label: "", description: "", expected_result: "", required: true }]);
  const removeStep = (id) => setSteps((prev) => prev.filter((s) => s.id !== id));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await base44.functions.invoke("saveLaunchTestChecklist", {
        action: "upsert",
        business_profile_id: businessProfileId,
        checklist_id: checklist?.id || null,
        fields: { launch_id: launch.id, title, outcome_being_tested: outcome, steps, status: checklist?.status || "draft" },
      });
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-md border border-gold/30 p-3">
      <h4 className="font-semibold text-sm">{checklist ? "Edit checklist" : "Create end-to-end test checklist"}</h4>
      <div>
        <Label htmlFor="lt-title">Checklist title *</Label>
        <Input id="lt-title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5" required />
      </div>
      <div>
        <Label htmlFor="lt-outcome">First promised outcome being tested</Label>
        <Input id="lt-outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} className="mt-1.5" placeholder="e.g. customer service requests reach the business" />
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label>Steps (configurable per client)</Label>
          {!checklist && <Button type="button" variant="outline" size="sm" onClick={() => { setTitle("BOT Internal Sales pilot"); setOutcome("Capture and follow up with a prospect through a verified demo"); setSteps(BOT_SALES_STEPS()); }}>Use BOT sales pilot steps</Button>}
        </div>
        {steps.map((s, i) => (
          <div key={s.id} className="rounded-md border border-border p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Step {i + 1}</span>
              <Button type="button" variant="ghost" size="icon" onClick={() => removeStep(s.id)} aria-label="Remove step"><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
            <Input value={s.label} onChange={(e) => updateStep(s.id, "label", e.target.value)} placeholder="Step label" required />
            <Textarea value={s.description} onChange={(e) => updateStep(s.id, "description", e.target.value)} placeholder="What to do" rows={2} />
            <Textarea value={s.expected_result} onChange={(e) => updateStep(s.id, "expected_result", e.target.value)} placeholder="Expected result" rows={2} />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={!!s.required} onChange={(e) => updateStep(s.id, "required", e.target.checked)} /> Required for outcome
            </label>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addStep}><Plus className="h-3.5 w-3.5" /> Add step</Button>
      </div>
      {error && <p role="alert" className="text-xs text-alert">Could not save the checklist. Try again.</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving || !title.trim()}>{saving ? "Saving…" : "Save checklist"}</Button>
      </div>
    </form>
  );
}