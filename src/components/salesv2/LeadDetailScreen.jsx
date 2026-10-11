import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Phone, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import ResponsiveSelect from "@/components/ui/responsive-select";
import LogCallSheet from "./LogCallSheet";
import { SALES_V2_MAIN_STAGES, SALES_V2_SIDE_STAGES, salesV2StageLabel } from "@/lib/salesV2";

const ALL_STAGES = [...SALES_V2_MAIN_STAGES, ...SALES_V2_SIDE_STAGES];
const EMPTY_CONV = { channel: "phone", outcome: "conversation_had", person_spoken_with: "", summary: "", next_step: "", next_follow_up: "" };

export default function LeadDetailScreen({ lead, todayLeadIds = [], onBack, onSave, onRecordConversation, onNextLead }) {
  const [selected, setSelected] = useState({ ...lead, _saved_stage: lead.stage, _reopen_reason: "", _deal_confirmation_reference: "" });
  const [conversations, setConversations] = useState([]);
  const [conv, setConv] = useState(EMPTY_CONV);
  const [error, setError] = useState("");
  const [logCallOpen, setLogCallOpen] = useState(false);

  useEffect(() => {
    setSelected({ ...lead, _saved_stage: lead.stage, _reopen_reason: "", _deal_confirmation_reference: "" });
  }, [lead.id]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const rows = await base44.entities.SalesV2Conversation.filter({ lead_id: lead.id }, "-occurred_at", 100);
        if (active) setConversations(rows || []);
      } catch { /* ignore */ }
    };
    load();
    return () => { active = false; };
  }, [lead.id]);

  const saveLead = async () => {
    setError("");
    const patch = {
      stage: selected.stage,
      priority: selected.priority || "unscored",
      next_follow_up: selected.next_follow_up || null,
      next_task: selected.next_task || "",
      estimated_value: Number(selected.estimated_value || 0),
      notes: selected.notes || "",
      do_not_contact: !!selected.do_not_contact,
      demo_status: selected.demo_status || "none",
      demo_at: selected.demo_at ? new Date(selected.demo_at).toISOString() : null,
    };
    try {
      const res = await base44.functions.invoke("saveSalesV2Lead", {
        lead_id: selected.id,
        expected_updated_date: selected.updated_date,
        fields: patch,
        reason: selected._reopen_reason || "",
        deal_confirmation_reference: selected._deal_confirmation_reference || "",
      });
      const data = res?.data;
      if (!data?.ok) throw new Error(data?.error || "Save failed.");
      const saved = data.lead;
      setSelected({ ...saved, _saved_stage: saved.stage, _reopen_reason: "", _deal_confirmation_reference: "" });
      onSave(saved);
    } catch (e2) {
      const message = e2?.data?.error || e2?.response?.data?.error || e2?.message || "Could not save lead.";
      setError(message);
      setSelected((cur) => (cur ? { ...cur, stage: cur._saved_stage || cur.stage } : cur));
    }
  };

  const recordConversation = async () => {
    if (!conv.summary.trim()) return setError("Add a conversation summary first.");
    setError("");
    try {
      const res = await base44.functions.invoke("recordSalesV2Conversation", { ...conv, lead_id: selected.id });
      const data = res?.data;
      if (!data?.ok) throw new Error(data?.error || "Could not record conversation.");
      setConv(EMPTY_CONV);
      const updated = { ...data.lead, _saved_stage: data.lead.stage };
      setSelected(updated);
      onRecordConversation(data.lead);
      const rows = await base44.entities.SalesV2Conversation.filter({ lead_id: selected.id }, "-occurred_at", 100);
      setConversations(rows || []);
    } catch (e2) {
      setError(e2?.message || "Could not record conversation.");
    }
  };

  const stageLocked = ["won", "lost"].includes(selected._saved_stage);

  const nextLeadId = (() => {
    const idx = todayLeadIds.indexOf(lead.id);
    if (idx >= 0 && idx < todayLeadIds.length - 1) return todayLeadIds[idx + 1];
    if (idx === -1 && todayLeadIds.length > 0) return todayLeadIds[0];
    return null;
  })();

  const handleCallSaved = async (updatedLead) => {
    setSelected({ ...updatedLead, _saved_stage: updatedLead.stage, _reopen_reason: "", _deal_confirmation_reference: "" });
    onRecordConversation(updatedLead);
    try {
      const rows = await base44.entities.SalesV2Conversation.filter({ lead_id: updatedLead.id }, "-occurred_at", 100);
      setConversations(rows || []);
    } catch { /* ignore */ }
  };

  const handleNextLead = (id) => {
    setLogCallOpen(false);
    onNextLead(id);
  };

  const handleBackToList = () => {
    setLogCallOpen(false);
    onBack();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background">
      <header
        className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-foreground hover:text-gold"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span className="text-sm font-medium">Back</span>
        </button>
        <p className="truncate font-semibold">{selected.business_name}</p>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-4">
        <div className="flex gap-2">
          {selected.phone && (
            <a
              href={`tel:${selected.phone}`}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-gold text-base font-semibold text-gold-foreground"
            >
              <Phone className="h-5 w-5" aria-hidden="true" /> Call
            </a>
          )}
          <Button
            onClick={() => setLogCallOpen(true)}
            variant="outline"
            className="flex-1 border-gold/40 text-gold"
          >
            <ClipboardList className="h-5 w-5" /> Log call
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-5 p-4 pb-24">
        {error && (
          <div role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Stage">
              <ResponsiveSelect
                disabled={stageLocked}
                value={selected.stage}
                onChange={(v) => setSelected({ ...selected, stage: v })}
                title="Stage"
                options={ALL_STAGES.map((s) => ({ value: s, label: salesV2StageLabel(s) }))}
              />
            </Field>
            <Field label="Next follow-up">
              <Input type="date" value={selected.next_follow_up || ""} onChange={(e) => setSelected({ ...selected, next_follow_up: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Demo status">
              <ResponsiveSelect
                value={selected.demo_status || "none"}
                onChange={(v) => setSelected({ ...selected, demo_status: v })}
                title="Demo status"
                options={["none", "booked", "completed", "no_show", "cancelled"].map((x) => ({ value: x, label: x.replace(/_/g, " ") }))}
              />
            </Field>
            <Field label="Demo at">
              <Input type="datetime-local" value={selected.demo_at ? selected.demo_at.slice(0, 16) : ""} onChange={(e) => setSelected({ ...selected, demo_at: e.target.value })} />
            </Field>
          </div>
          {selected.stage === "won" && selected._saved_stage !== "won" && (
            <Field label="Deal confirmation / reference *">
              <Input value={selected._deal_confirmation_reference || ""} onChange={(e) => setSelected({ ...selected, _deal_confirmation_reference: e.target.value })} placeholder="Signed proposal, verbal yes, contract reference..." />
            </Field>
          )}
          <Field label="Next task">
            <Input value={selected.next_task || ""} onChange={(e) => setSelected({ ...selected, next_task: e.target.value })} />
          </Field>
          <Field label="Shared notes">
            <Textarea rows={3} value={selected.notes || ""} onChange={(e) => setSelected({ ...selected, notes: e.target.value })} />
          </Field>
          <Button onClick={saveLead} className="w-full">Save lead</Button>
        </div>

        <hr className="border-border" />

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gold">Record activity</h3>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Channel">
              <ResponsiveSelect value={conv.channel} onChange={(v) => setConv({ ...conv, channel: v })} title="Channel" options={["phone", "email", "sms", "video", "in_person", "other"].map((x) => ({ value: x, label: x.replace(/_/g, " ") }))} />
            </Field>
            <Field label="Outcome">
              <ResponsiveSelect value={conv.outcome} onChange={(v) => setConv({ ...conv, outcome: v })} title="Outcome" options={["no_answer", "voicemail", "conversation_had", "follow_up_scheduled", "not_interested", "successful_commitment"].map((x) => ({ value: x, label: x.replace(/_/g, " ") }))} />
            </Field>
          </div>
          <Field label="Summary">
            <Textarea rows={2} value={conv.summary} onChange={(e) => setConv({ ...conv, summary: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Next step">
              <Input value={conv.next_step} onChange={(e) => setConv({ ...conv, next_step: e.target.value })} />
            </Field>
            <Field label="Follow-up">
              <Input type="date" value={conv.next_follow_up} onChange={(e) => setConv({ ...conv, next_follow_up: e.target.value })} />
            </Field>
          </div>
          <Button variant="outline" onClick={recordConversation} className="w-full">Record activity</Button>
        </div>

        <hr className="border-border" />

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Activity history</h3>
          {conversations.length ? conversations.map((c) => (
            <div key={c.id} className="rounded-md border border-border p-3">
              <p className="text-xs text-gold">{c.channel} · {c.outcome}</p>
              <p className="mt-1 text-sm">{c.summary}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">{new Date(c.occurred_at).toLocaleString()}</p>
            </div>
          )) : <p className="text-xs text-muted-foreground">No activity yet.</p>}
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Stage history</h3>
          {selected.stage_history?.length ? [...selected.stage_history].sort((a, b) => String(b.at).localeCompare(String(a.at))).map((h, i) => (
            <div key={`${h.at}-${i}`} className="rounded-md border border-border p-3">
              <p className="text-xs">
                <span className="text-muted-foreground">{salesV2StageLabel(h.from_stage)} → </span>
                <span className="text-gold">{salesV2StageLabel(h.to_stage)}</span>
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {new Date(h.at).toLocaleString()} · {h.by_name || h.by_user_id || "Unknown"}{h.reason ? ` · ${h.reason}` : ""}
              </p>
            </div>
          )) : <p className="text-xs text-muted-foreground">No stage changes yet.</p>}
        </div>
      </div>

      <LogCallSheet
        open={logCallOpen}
        lead={selected}
        nextLeadId={nextLeadId}
        onClose={() => setLogCallOpen(false)}
        onSaved={handleCallSaved}
        onNextLead={handleNextLead}
        onBackToList={handleBackToList}
      />
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}