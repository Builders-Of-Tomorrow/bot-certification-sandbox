import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { PIPELINE_STAGES, stageLabel } from "@/lib/salesHelpers";

const CALL_STATUS = ["not_called", "no_answer", "voicemail", "connected"];
const INTEREST = ["unknown", "not_interested", "open_to_discussion", "interested"];
const DEMO_STATUS = ["none", "booked", "completed", "no_show", "cancelled"];

const toOptions = (arr) => arr.map((s) => ({ value: s, label: stageLabel(s) }));

function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Section({ title, tone = "gold", children }) {
  return (
    <div className="space-y-3">
      <h3 className={`font-heading text-xs font-semibold uppercase tracking-wider ${tone === "success" ? "text-success" : tone === "alert" ? "text-alert" : "text-gold"}`}>{title}</h3>
      {children}
    </div>
  );
}

// Presentational form for the full sales process: stage → next action → last
// contact → what they cared about → demo → offer → outcome → shared notes.
// No automation here — the closer sets every field manually.
export default function LeadSalesForm({ form, setForm }) {
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const select = (k) => (v) => setForm({ ...form, [k]: v });
  return (
    <div className="space-y-4">
      <Section title="Stage & next action">
        <Field label="Pipeline stage">
          <ResponsiveSelect value={form.status} onChange={select("status")} options={toOptions(PIPELINE_STAGES)} title="Pipeline stage" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Next follow-up">
            <Input type="date" value={form.next_follow_up || ""} onChange={set("next_follow_up")} />
          </Field>
          <Field label="Next action owner">
            <Input value={form.next_action_owner || ""} onChange={set("next_action_owner")} placeholder="Who's next" />
          </Field>
        </div>
        <Field label="Next task">
          <Input value={form.next_task || ""} onChange={set("next_task")} placeholder="The very next thing to do" />
        </Field>
      </Section>

      <Section title="Last contact">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Last contacted">
            <Input type="datetime-local" value={form.last_contacted || ""} onChange={set("last_contacted")} />
          </Field>
          <Field label="Call status">
            <ResponsiveSelect value={form.call_status} onChange={select("call_status")} options={toOptions(CALL_STATUS)} title="Call status" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Contact method">
            <Input value={form.contact_method || ""} onChange={set("contact_method")} placeholder="Phone, email..." />
          </Field>
          <Field label="Person spoken with">
            <Input value={form.person_spoken_with || ""} onChange={set("person_spoken_with")} placeholder="Decision maker" />
          </Field>
        </div>
      </Section>

      <Section title="What they cared about">
        <Field label="Interest">
          <ResponsiveSelect value={form.interest} onChange={select("interest")} options={toOptions(INTEREST)} title="Interest" />
        </Field>
        <Field label="What they cared about">
          <Textarea rows={2} value={form.what_they_cared_about || ""} onChange={set("what_they_cared_about")} placeholder="Their priorities, pain points, goals" />
        </Field>
        <Field label="What they said">
          <Textarea rows={2} value={form.what_they_said || ""} onChange={set("what_they_said")} placeholder="Key quotes or statements" />
        </Field>
        <Field label="Questions & objections">
          <Textarea rows={2} value={form.questions_objections || ""} onChange={set("questions_objections")} placeholder="Open questions, pushback" />
        </Field>
      </Section>

      <Section title="Demo">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Demo status">
            <ResponsiveSelect value={form.demo_status} onChange={select("demo_status")} options={toOptions(DEMO_STATUS)} title="Demo status" />
          </Field>
          <Field label="Demo at">
            <Input type="datetime-local" value={form.demo_at || ""} onChange={set("demo_at")} />
          </Field>
        </div>
        <Field label="Demo outcome">
          <Input value={form.demo_outcome || ""} onChange={set("demo_outcome")} placeholder="What happened in the demo" />
        </Field>
      </Section>

      <Section title="Offer">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Offer presented">
            <Input value={form.offer_presented || ""} onChange={set("offer_presented")} placeholder="What you proposed" />
          </Field>
          <Field label="Offer date">
            <Input type="date" value={form.offer_date || ""} onChange={set("offer_date")} />
          </Field>
        </div>
      </Section>

      {form.status === "won" && (
        <Section title="Won" tone="success">
          <Field label="Won date">
            <Input type="date" value={form.won_date || ""} onChange={set("won_date")} />
          </Field>
        </Section>
      )}
      {form.status === "lost" && (
        <Section title="Lost" tone="alert">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Lost date">
              <Input type="date" value={form.lost_date || ""} onChange={set("lost_date")} />
            </Field>
            <Field label="Lost reason">
              <Input value={form.lost_reason || ""} onChange={set("lost_reason")} placeholder="Why lost" />
            </Field>
          </div>
        </Section>
      )}

      <Section title="Notes (shared with next closer)">
        <Field label="Running notes">
          <Textarea rows={3} value={form.notes || ""} onChange={set("notes")} placeholder="Context the next closer should see" />
        </Field>
      </Section>
    </div>
  );
}