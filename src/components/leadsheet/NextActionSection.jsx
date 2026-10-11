import React from "react";
import SheetField from "./SheetField";
import BookCallButton from "./BookCallButton";

export default function NextActionSection({ form, setForm }) {
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  return (
    <div className="ls-next">
      <div className="ls-grid ls-grid-2">
        <SheetField label="Next task">
          <input className="ls-input" value={form.next_task} onChange={set("next_task")} placeholder="Next concrete step" />
        </SheetField>
        <SheetField label="Responsible person">
          <input className="ls-input" value={form.next_action_owner} onChange={set("next_action_owner")} placeholder="Who owns it" />
        </SheetField>
        <SheetField label="Follow-up date">
          <input type="date" className="ls-input" value={form.next_follow_up} onChange={set("next_follow_up")} />
        </SheetField>
      </div>
      <BookCallButton form={form} />
      <p className="ls-muted mt-2">Shared with Call notes — updating here updates both.</p>
    </div>
  );
}