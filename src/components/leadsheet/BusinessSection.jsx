import React from "react";
import SheetField from "./SheetField";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { LEAD_STAGES, PRIORITIES } from "@/lib/leadSheetHelpers";

// Lead-sheet gold styling for the ResponsiveSelect trigger (matches the
// previous .ls-select look: black bg, gold text, white/45 border, 44px tall).
const LS_SELECT = "min-h-[44px] bg-background text-gold border-white/45";

export default function BusinessSection({ form, setForm }) {
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const setVal = (field) => (v) => setForm({ ...form, [field]: v });
  return (
    <div className="ls-grid ls-grid-2">
      <SheetField label="Business name *">
        <input className="ls-input" value={form.business_name} onChange={set("business_name")} placeholder="Required" />
      </SheetField>
      <SheetField label="Industry">
        <input className="ls-input" value={form.industry} onChange={set("industry")} placeholder="e.g. Landscaping" />
      </SheetField>
      <SheetField label="Town / location">
        <input className="ls-input" value={form.location} onChange={set("location")} placeholder="Town or region" />
      </SheetField>
      <SheetField label="Lead stage">
        <ResponsiveSelect value={form.lead_stage} onChange={setVal("lead_stage")} options={LEAD_STAGES} title="Lead stage" className={LS_SELECT} />
      </SheetField>
      <SheetField label="Priority">
        <ResponsiveSelect value={form.priority} onChange={setVal("priority")} options={PRIORITIES} title="Priority" className={LS_SELECT} />
      </SheetField>
      <SheetField label="BOT fit score (0–100)" hint="0 = Unscored">
        <input type="number" min="0" max="100" className="ls-input" value={form.bot_fit_score} onChange={set("bot_fit_score")} />
      </SheetField>
      <div style={{ gridColumn: "1 / -1" }}>
        <SheetField label="BOT fit explanation" hint="Short, evidence-based">
          <textarea className="ls-textarea" rows={2} value={form.bot_fit_explanation} onChange={set("bot_fit_explanation")} placeholder="Why this business fits BOT, based on verified facts" />
        </SheetField>
      </div>
      <label className="flex min-h-[44px] items-center gap-2" style={{ gridColumn: "1 / -1" }}>
        <input type="checkbox" checked={!!form.is_sample} onChange={(e) => setForm({ ...form, is_sample: e.target.checked })} className="h-4 w-4" />
        <span className="ls-muted">Demo / test record (excluded from real totals)</span>
      </label>
    </div>
  );
}