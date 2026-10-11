import React from "react";
import SheetField from "./SheetField";
import RecordConversationForm from "./RecordConversationForm";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { CALL_STATUSES, INTEREST_LEVELS } from "@/lib/leadSheetHelpers";

// Lead-sheet gold styling for the ResponsiveSelect trigger (matches the
// previous .ls-select look: black bg, gold text, white/45 border, 44px tall).
const LS_SELECT = "min-h-[44px] bg-background text-gold border-white/45";

export default function CallNotesSection({ form, setForm, onSaveNotes, saving, leadId, profileId, onConversationRecorded }) {
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const setVal = (field) => (v) => setForm({ ...form, [field]: v });
  return (
    <>
      <RecordConversationForm leadId={leadId} profileId={profileId} onRecorded={onConversationRecorded} />
      <hr className="ls-divider my-3" />
      <div className="ls-grid ls-grid-2">
        <SheetField label="Call status">
          <ResponsiveSelect value={form.call_status} onChange={setVal("call_status")} options={CALL_STATUSES} title="Call status" className={LS_SELECT} />
        </SheetField>
        <SheetField label="Last contact date">
          <input type="datetime-local" className="ls-input" value={form.last_contacted} onChange={set("last_contacted")} />
        </SheetField>
        <SheetField label="Contact method">
          <input className="ls-input" value={form.contact_method} onChange={set("contact_method")} placeholder="Phone, email, in person…" />
        </SheetField>
        <SheetField label="Person spoken with">
          <input className="ls-input" value={form.person_spoken_with} onChange={set("person_spoken_with")} />
        </SheetField>
      </div>
      <SheetField label="What they actually said">
        <textarea className="ls-textarea" rows={3} value={form.what_they_said} onChange={set("what_they_said")} />
      </SheetField>
      <SheetField label="What they cared about">
        <textarea className="ls-textarea" rows={2} value={form.what_they_cared_about} onChange={set("what_they_cared_about")} />
      </SheetField>
      <SheetField label="Questions / objections">
        <textarea className="ls-textarea" rows={2} value={form.questions_objections} onChange={set("questions_objections")} />
      </SheetField>
      <div className="ls-grid ls-grid-2">
        <SheetField label="Interest">
          <ResponsiveSelect value={form.interest} onChange={setVal("interest")} options={INTEREST_LEVELS} title="Interest" className={LS_SELECT} />
        </SheetField>
        <SheetField label="Demo date">
          <input type="datetime-local" className="ls-input" value={form.demo_at} onChange={set("demo_at")} />
        </SheetField>
        <SheetField label="Demo outcome">
          <input className="ls-input" value={form.demo_outcome} onChange={set("demo_outcome")} />
        </SheetField>
        <SheetField label="Offer presented">
          <input className="ls-input" value={form.offer_presented} onChange={set("offer_presented")} />
        </SheetField>
        <SheetField label="Offer date">
          <input type="date" className="ls-input" value={form.offer_date} onChange={set("offer_date")} />
        </SheetField>
      </div>
      <div className="ls-next mt-3">
        <span className="ls-label">Next action (shared with Next action section)</span>
        <div className="ls-grid ls-grid-2">
          <SheetField label="Next task"><input className="ls-input" value={form.next_task} onChange={set("next_task")} /></SheetField>
          <SheetField label="Responsible person"><input className="ls-input" value={form.next_action_owner} onChange={set("next_action_owner")} /></SheetField>
          <SheetField label="Follow-up date"><input type="date" className="ls-input" value={form.next_follow_up} onChange={set("next_follow_up")} /></SheetField>
        </div>
      </div>
      <div className="ls-grid ls-grid-2 mt-3">
        <SheetField label="Do-not-contact">
          <label className="flex min-h-[44px] items-center gap-2">
            <input type="checkbox" checked={!!form.do_not_contact} onChange={(e) => setForm({ ...form, do_not_contact: e.target.checked })} className="h-4 w-4" />
            <span className="ls-muted">Mark do-not-contact</span>
          </label>
        </SheetField>
        <SheetField label="Do-not-contact reason">
          <input className="ls-input" value={form.do_not_contact_reason} onChange={set("do_not_contact_reason")} />
        </SheetField>
      </div>
      <SheetField label="General notes">
        <textarea className="ls-textarea" rows={2} value={form.notes} onChange={set("notes")} />
      </SheetField>
      <div className="mt-3">
        <button type="button" className="ls-btn ls-btn-primary" onClick={onSaveNotes} disabled={saving}>
          {saving ? "Saving…" : "Save Notes"}
        </button>
      </div>
    </>
  );
}