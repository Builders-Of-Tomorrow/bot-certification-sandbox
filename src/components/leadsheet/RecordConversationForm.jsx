import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { toast } from "@/components/ui/use-toast";
import SheetField from "./SheetField";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { CONVERSATION_OUTCOMES, COMMITMENT_TYPES, CONVERSATION_CHANNELS } from "@/lib/leadSheetHelpers";

// Lead-sheet gold styling for the ResponsiveSelect trigger (matches the
// previous .ls-select look: black bg, gold text, white/45 border, 44px tall).
const LS_SELECT = "min-h-[44px] bg-background text-gold border-white/45";

// Compact form that records a Conversation against the current lead. When the
// outcome is "successful_commitment", the Conversation Outcome Pipeline Update
// workflow fires automatically and advances the lead's pipeline stage.
export default function RecordConversationForm({ leadId, profileId, onRecorded }) {
  const [form, setForm] = useState({
    outcome: "conversation_had",
    channel: "phone",
    person_spoken_with: "",
    summary: "",
    commitment_type: "general",
    commitment_detail: "",
    next_step: "",
    next_follow_up: "",
  });
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const setVal = (field) => (v) => setForm({ ...form, [field]: v });
  const isCommitment = form.outcome === "successful_commitment";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !leadId) return;
    setSaving(true);
    try {
      const user = await base44.auth.me().catch(() => null);
      await base44.entities.Conversation.create({
        lead_id: leadId,
        business_profile_id: profileId || undefined,
        owner_user_id: user?.id || undefined,
        channel: form.channel,
        direction: "outbound",
        person_spoken_with: form.person_spoken_with,
        occurred_at: new Date().toISOString(),
        summary: form.summary,
        outcome: form.outcome,
        commitment_type: isCommitment ? form.commitment_type : "general",
        commitment_detail: isCommitment ? form.commitment_detail : "",
        next_step: form.next_step,
        next_follow_up: form.next_follow_up || undefined,
        pipeline_updated: false,
      });
      toast({
        title: "Conversation recorded",
        description: isCommitment
          ? "Successful commitment logged — the pipeline stage will advance automatically."
          : "The conversation has been added to the lead's timeline.",
      });
      setForm({
        outcome: "conversation_had",
        channel: "phone",
        person_spoken_with: "",
        summary: "",
        commitment_type: "general",
        commitment_detail: "",
        next_step: "",
        next_follow_up: "",
      });
      // Give the workflow a moment to update the lead, then refresh the sheet.
      if (isCommitment) {
        setTimeout(() => onRecorded?.(), 1200);
      } else {
        onRecorded?.();
      }
    } catch (err) {
      toast({
        title: "Could not record conversation",
        description: err?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="ls-next">
      <span className="ls-label">Record a conversation outcome</span>
      <div className="ls-grid ls-grid-2">
        <SheetField label="Outcome">
          <ResponsiveSelect value={form.outcome} onChange={setVal("outcome")} options={CONVERSATION_OUTCOMES} title="Outcome" className={LS_SELECT} />
        </SheetField>
        <SheetField label="Channel">
          <ResponsiveSelect value={form.channel} onChange={setVal("channel")} options={CONVERSATION_CHANNELS} title="Channel" className={LS_SELECT} />
        </SheetField>
        <SheetField label="Person spoken with">
          <input className="ls-input" value={form.person_spoken_with} onChange={set("person_spoken_with")} placeholder="Who you talked to" />
        </SheetField>
        <SheetField label="Follow-up date">
          <input type="date" className="ls-input" value={form.next_follow_up} onChange={set("next_follow_up")} />
        </SheetField>
      </div>
      <SheetField label="What they said">
        <textarea className="ls-textarea" rows={2} value={form.summary} onChange={set("summary")} placeholder="Summary of the conversation" />
      </SheetField>
      {isCommitment && (
        <div className="ls-grid ls-grid-2">
          <SheetField label="What they committed to">
            <ResponsiveSelect value={form.commitment_type} onChange={setVal("commitment_type")} options={COMMITMENT_TYPES} title="What they committed to" className={LS_SELECT} />
          </SheetField>
          <SheetField label="Commitment detail">
            <input className="ls-input" value={form.commitment_detail} onChange={set("commitment_detail")} placeholder="What exactly was agreed" />
          </SheetField>
        </div>
      )}
      <SheetField label="Next step">
        <input className="ls-input" value={form.next_step} onChange={set("next_step")} placeholder="Immediate next action" />
      </SheetField>
      <div className="mt-2">
        <button type="submit" className="ls-btn ls-btn-primary" disabled={saving || !leadId}>
          {saving ? "Recording…" : "Record conversation"}
        </button>
      </div>
    </form>
  );
}