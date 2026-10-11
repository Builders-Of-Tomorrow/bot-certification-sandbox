import React from "react";
import SheetField from "./SheetField";
import { EMPTY_OPPORTUNITY } from "@/lib/leadSheetHelpers";

export default function OpportunitiesSection({ form, setForm }) {
  const ops = form.bot_opportunities || [];
  const update = (i, field, value) => {
    const next = ops.map((o, idx) => (idx === i ? { ...o, [field]: value } : o));
    setForm({ ...form, bot_opportunities: next });
  };
  const add = () => { if (ops.length < 3) setForm({ ...form, bot_opportunities: [...ops, { ...EMPTY_OPPORTUNITY }] }); };
  const remove = (i) => setForm({ ...form, bot_opportunities: ops.filter((_, idx) => idx !== i) });

  return (
    <>
      <p className="ls-muted">Label possibilities clearly. Outcomes are goals to test, not guarantees. Strongest first.</p>
      {ops.map((o, i) => (
        <div key={i} className="ls-warn mt-3">
          <div className="flex items-center justify-between">
            <strong className="ls-h" style={{ fontSize: "0.95rem" }}>Opportunity {i + 1}</strong>
            <button type="button" className="ls-btn" onClick={() => remove(i)}>Remove</button>
          </div>
          <div className="ls-grid ls-grid-2 mt-2">
            <SheetField label="Verified observation"><textarea className="ls-textarea" rows={2} value={o.observation} onChange={(e) => update(i, "observation", e.target.value)} /></SheetField>
            <SheetField label="Possible manual-work problem"><textarea className="ls-textarea" rows={2} value={o.problem} onChange={(e) => update(i, "problem", e.target.value)} /></SheetField>
            <SheetField label="Discovery question"><input className="ls-input" value={o.discovery_question} onChange={(e) => update(i, "discovery_question", e.target.value)} /></SheetField>
            <SheetField label="Proposed BOT workflow"><textarea className="ls-textarea" rows={2} value={o.workflow} onChange={(e) => update(i, "workflow", e.target.value)} /></SheetField>
            <SheetField label="Intended business outcome"><input className="ls-input" value={o.outcome} onChange={(e) => update(i, "outcome", e.target.value)} /></SheetField>
            <SheetField label="Metric to measure"><input className="ls-input" value={o.metric} onChange={(e) => update(i, "metric", e.target.value)} /></SheetField>
            <SheetField label="Required access / approval"><input className="ls-input" value={o.required_access} onChange={(e) => update(i, "required_access", e.target.value)} /></SheetField>
          </div>
        </div>
      ))}
      {ops.length < 3 && <button type="button" className="ls-btn mt-3" onClick={add}>Add opportunity</button>}
    </>
  );
}