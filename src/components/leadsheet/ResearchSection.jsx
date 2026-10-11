import React from "react";
import SheetField from "./SheetField";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { DIGITAL_PRESENCE_OPTS, scoreTotal, EMPTY_SOURCE } from "@/lib/leadSheetHelpers";
import { RESEARCH_GUIDANCE } from "@/lib/leadResearchGuidance";

// Lead-sheet gold styling for the ResponsiveSelect trigger (matches the
// previous .ls-select look: black bg, gold text, white/45 border, 44px tall).
const LS_SELECT = "min-h-[44px] bg-background text-gold border-white/45";

const dpField = (label, key, dp, setDp) => (
  <SheetField label={label}>
    <ResponsiveSelect
      value={dp[key]}
      onChange={(v) => setDp(key, v)}
      options={DIGITAL_PRESENCE_OPTS}
      title={label}
      className={LS_SELECT}
    />
  </SheetField>
);

export default function ResearchSection({ form, setForm }) {
  const sources = form.research_sources || [];
  const dp = form.digital_presence || {};
  const ps = form.priority_scoring || {};
  const history = form.contact_history || [];

  const setSource = (i, field, value) => {
    const next = sources.map((s, idx) => (idx === i ? { ...s, [field]: value } : s));
    setForm({ ...form, research_sources: next });
  };
  const addSource = () => setForm({ ...form, research_sources: [...sources, { ...EMPTY_SOURCE }] });
  const removeSource = (i) => setForm({ ...form, research_sources: sources.filter((_, idx) => idx !== i) });
  const setDp = (field, value) => setForm({ ...form, digital_presence: { ...dp, [field]: value } });
  const setPs = (field) => (e) => setForm({ ...form, priority_scoring: { ...ps, [field]: e.target.value } });

  return (
    <>
      <details open>
        <summary>Sources</summary>
        {sources.map((s, i) => (
          <div key={i} className="ls-warn mb-2">
            <div className="ls-grid ls-grid-2">
              <SheetField label="Source link"><input className="ls-input" value={s.link} onChange={(e) => setSource(i, "link", e.target.value)} /></SheetField>
              <SheetField label="Date checked"><input type="date" className="ls-input" value={s.date_checked} onChange={(e) => setSource(i, "date_checked", e.target.value)} /></SheetField>
            </div>
            <SheetField label="Fact supported"><textarea className="ls-textarea" rows={2} value={s.fact} onChange={(e) => setSource(i, "fact", e.target.value)} /></SheetField>
            <SheetField label="Unknowns requiring verification"><textarea className="ls-textarea" rows={2} value={s.unknowns} onChange={(e) => setSource(i, "unknowns", e.target.value)} /></SheetField>
            <button type="button" className="ls-btn" onClick={() => removeSource(i)}>Remove source</button>
          </div>
        ))}
        <button type="button" className="ls-btn" onClick={addSource}>Add source</button>
      </details>

      <details>
        <summary>Digital presence</summary>
        <div className="ls-grid ls-grid-2">
          {dpField("Website & mobile usability", "website_usability", dp, setDp)}
          {dpField("Quote / contact forms", "quote_forms", dp, setDp)}
          {dpField("Online booking", "online_booking", dp, setDp)}
          {dpField("Service information", "service_info", dp, setDp)}
          {dpField("Review presence", "review_presence", dp, setDp)}
          {dpField("Facebook activity", "facebook_activity", dp, setDp)}
        </div>
        <SheetField label="Visible customer journey"><textarea className="ls-textarea" rows={2} value={dp.customer_journey} onChange={(e) => setDp("customer_journey", e.target.value)} /></SheetField>
      </details>

      <details>
        <summary>Priority scoring</summary>
        <div className="ls-grid ls-grid-2">
          <SheetField label="Industry / service fit (0–20)"><input type="number" min="0" max="20" className="ls-input" value={ps.industry_fit} onChange={setPs("industry_fit")} /></SheetField>
          <SheetField label="Evidence for BOT use case (0–25)"><input type="number" min="0" max="25" className="ls-input" value={ps.evidence} onChange={setPs("evidence")} /></SheetField>
          <SheetField label="Verified contactability (0–15)"><input type="number" min="0" max="15" className="ls-input" value={ps.contactability} onChange={setPs("contactability")} /></SheetField>
          <SheetField label="Timing / opening signal (0–15)"><input type="number" min="0" max="15" className="ls-input" value={ps.timing} onChange={setPs("timing")} /></SheetField>
          <SheetField label="First implementation feasibility (0–25)"><input type="number" min="0" max="25" className="ls-input" value={ps.feasibility} onChange={setPs("feasibility")} /></SheetField>
        </div>
        <div className="ls-banner mt-2">Total: {scoreTotal(ps)} / 100 {scoreTotal(ps) === 0 && <span className="ls-muted">· Unscored</span>}</div>
        <p className="ls-muted">Missing evidence earns no points. Fit score is not buying intent.</p>
      </details>

      <details>
        <summary>Contact history ({history.length})</summary>
        {history.length === 0 && <p className="ls-muted">No recorded contact yet.</p>}
        {history.map((h, i) => (
          <div key={i} className="ls-warn mb-2">
            <p><strong>{h.date ? new Date(h.date).toLocaleString() : "—"}</strong> · {h.method || "—"}</p>
            <p className="ls-muted">Person: {h.person || "—"}</p>
            <p>Summary: {h.summary || "—"}</p>
            <p className="ls-muted">Next step: {h.next_step || "—"} · Follow-up: {h.follow_up_due || "—"}</p>
          </div>
        ))}
        <p className="ls-muted">New activity is appended on Save Notes. Previous entries are preserved.</p>
      </details>

      <details>
        <summary>Research guidance</summary>
        <pre className="ls-muted" style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: "0.85rem", margin: 0 }}>{RESEARCH_GUIDANCE}</pre>
      </details>
    </>
  );
}