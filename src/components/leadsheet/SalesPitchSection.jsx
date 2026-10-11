import React from "react";
import SheetField from "./SheetField";

export default function SalesPitchSection({ form, setForm }) {
  const sp = form.sales_pitch || {};
  const set = (field) => (e) => setForm({ ...form, sales_pitch: { ...sp, [field]: e.target.value } });
  return (
    <>
      <SheetField label="Opening hook" hint="Max 20 words">
        <input className="ls-input" value={sp.hook} onChange={set("hook")} maxLength={140} placeholder="Tailored, specific to this business" />
      </SheetField>
      <SheetField label="Short pitch (one workflow → one outcome)">
        <textarea className="ls-textarea" rows={2} value={sp.pitch} onChange={set("pitch")} />
      </SheetField>
      <SheetField label="Three discovery questions">
        <textarea className="ls-textarea" rows={3} value={sp.discovery_questions} onChange={set("discovery_questions")} placeholder="One per line" />
      </SheetField>
      <SheetField label="Relevant demo">
        <textarea className="ls-textarea" rows={2} value={sp.demo} onChange={set("demo")} />
      </SheetField>
      <SheetField label="Possible objection" hint="Hypothetical">
        <textarea className="ls-textarea" rows={2} value={sp.objection} onChange={set("objection")} />
      </SheetField>
      <SheetField label="Suggested response">
        <textarea className="ls-textarea" rows={2} value={sp.response} onChange={set("response")} />
      </SheetField>
    </>
  );
}