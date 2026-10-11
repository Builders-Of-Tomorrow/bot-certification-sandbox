import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { X, CheckCircle2, ChevronRight, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { localDateStr } from "@/lib/salesV2Today";

const OUTCOMES = [
  { value: "no_answer", label: "No answer" },
  { value: "voicemail", label: "Voicemail" },
  { value: "conversation_had", label: "Conversation" },
  { value: "follow_up_scheduled", label: "Follow-up scheduled" },
  { value: "not_interested", label: "Not interested" },
  { value: "successful_commitment", label: "Commitment" },
];

const DEFAULT_DRAFT = {
  outcome: "conversation_had",
  person_spoken_with: "",
  summary: "",
  next_step: "",
  next_follow_up: "",
  no_follow_up_needed: false,
};

function draftKey(leadId) {
  return `salesv2_logcall_draft_${leadId}`;
}

function loadDraft(leadId) {
  try {
    const raw = localStorage.getItem(draftKey(leadId));
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

function saveDraft(leadId, draft) {
  try {
    localStorage.setItem(draftKey(leadId), JSON.stringify(draft));
  } catch { /* ignore */ }
}

function clearDraft(leadId) {
  try {
    localStorage.removeItem(draftKey(leadId));
  } catch { /* ignore */ }
}

export default function LogCallSheet({ open, lead, nextLeadId, onClose, onSaved, onNextLead, onBackToList }) {
  const [draft, setDraft] = useState(DEFAULT_DRAFT);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && lead) {
      const stored = loadDraft(lead.id);
      setDraft(stored || { ...DEFAULT_DRAFT });
      setSaved(false);
      setError("");
    }
  }, [open, lead?.id]);

  useEffect(() => {
    if (open && lead) saveDraft(lead.id, draft);
  }, [draft, open, lead?.id]);

  if (!open || !lead) return null;

  const isActive = !["won", "lost"].includes(lead.stage);
  const hasFollowUp = !!draft.next_follow_up || draft.no_follow_up_needed;
  const canSave = !!draft.summary.trim() && (!isActive || hasFollowUp) && !saving;

  const setField = (field, value) => setDraft((d) => ({ ...d, [field]: value }));

  const setQuickDate = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    setField("next_follow_up", localDateStr(d));
    setField("no_follow_up_needed", false);
  };

  const toggleNoFollowUp = () => {
    const newVal = !draft.no_follow_up_needed;
    setField("no_follow_up_needed", newVal);
    if (newVal) setField("next_follow_up", "");
  };

  const handleSave = async () => {
    if (!draft.summary.trim()) {
      setError("Add a note about the call.");
      return;
    }
    if (isActive && !hasFollowUp) {
      setError("Set a follow-up date or mark 'No follow-up needed'.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await base44.functions.invoke("recordSalesV2Conversation", {
        lead_id: lead.id,
        channel: "phone",
        outcome: draft.outcome,
        person_spoken_with: draft.person_spoken_with,
        summary: draft.summary,
        next_step: draft.next_step,
        next_follow_up: draft.no_follow_up_needed ? undefined : draft.next_follow_up || undefined,
      });
      const data = res?.data;
      if (!data?.ok) throw new Error(data?.error || "Could not save call.");
      clearDraft(lead.id);
      onSaved(data.lead);
      setSaved(true);
    } catch (e) {
      setError(e?.message || "Could not save call.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={saved ? undefined : onClose} />
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-border bg-card"
        style={{ paddingBottom: "calc(2rem + env(safe-area-inset-bottom))" }}
      >
        {saved ? (
          <div className="p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold">Call logged</h2>
            <p className="mt-1 text-sm text-muted-foreground">The note was added to history.</p>
            <div className="mt-5 space-y-2">
              {nextLeadId && (
                <Button onClick={() => onNextLead(nextLeadId)} className="w-full">
                  Next lead <ChevronRight className="h-4 w-4" />
                </Button>
              )}
              <Button variant="outline" onClick={onBackToList} className="w-full">
                <List className="h-4 w-4" /> Back to list
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Log call</h2>
              <button onClick={onClose} className="text-muted-foreground hover:text-foreground" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <Label className="mb-2 block">Outcome</Label>
                <div className="grid grid-cols-2 gap-2">
                  {OUTCOMES.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => setField("outcome", o.value)}
                      className={`rounded-lg border p-3 text-sm font-medium transition-colors ${
                        draft.outcome === o.value
                          ? "border-gold bg-gold/15 text-gold"
                          : "border-border bg-secondary/50 text-foreground hover:border-gold/40"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="mb-1.5 block">Who you spoke with</Label>
                <Input
                  value={draft.person_spoken_with}
                  onChange={(e) => setField("person_spoken_with", e.target.value)}
                  placeholder="Name or role"
                />
              </div>

              <div>
                <Label className="mb-1.5 block">Note</Label>
                <Textarea
                  rows={3}
                  value={draft.summary}
                  onChange={(e) => setField("summary", e.target.value)}
                  placeholder="What happened on the call..."
                />
              </div>

              <div>
                <Label className="mb-1.5 block">Next step</Label>
                <Input
                  value={draft.next_step}
                  onChange={(e) => setField("next_step", e.target.value)}
                  placeholder="What's the next action?"
                />
              </div>

              <div>
                <Label className="mb-1.5 block">Next follow-up</Label>
                <div className="mb-2 flex flex-wrap gap-2">
                  {[
                    { label: "Tomorrow", offset: 1 },
                    { label: "In 3 days", offset: 3 },
                    { label: "Next week", offset: 7 },
                  ].map((chip) => {
                    const d = new Date();
                    d.setDate(d.getDate() + chip.offset);
                    const chipDate = localDateStr(d);
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setQuickDate(chip.offset)}
                        className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                          draft.next_follow_up === chipDate && !draft.no_follow_up_needed
                            ? "border-gold bg-gold/15 text-gold"
                            : "border-border text-foreground hover:border-gold/40"
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={toggleNoFollowUp}
                    className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                      draft.no_follow_up_needed
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-border text-foreground hover:border-gold/40"
                    }`}
                  >
                    No follow-up needed
                  </button>
                </div>
                <Input
                  type="date"
                  value={draft.next_follow_up}
                  onChange={(e) => {
                    setField("next_follow_up", e.target.value);
                    if (e.target.value) setField("no_follow_up_needed", false);
                  }}
                  disabled={draft.no_follow_up_needed}
                />
              </div>

              <Button onClick={handleSave} disabled={!canSave} className="w-full">
                {saving ? "Saving..." : "Save call"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}