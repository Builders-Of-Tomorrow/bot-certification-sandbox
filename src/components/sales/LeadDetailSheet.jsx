import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { stageLabel, money } from "@/lib/salesHelpers";
import LeadSalesForm from "@/components/sales/LeadSalesForm";
import LeadActivityHistory from "@/components/sales/LeadActivityHistory";
import { Phone, Mail, Save } from "lucide-react";

const OUTCOMES = ["no_answer", "voicemail", "conversation_had", "successful_commitment", "not_interested", "follow_up_scheduled"];
const CHANNELS = ["phone", "email", "in_person", "video", "sms", "other"];
const EMPTY_CONV = { outcome: "conversation_had", channel: "phone", person_spoken_with: "", summary: "", next_follow_up: "" };

// Slide-over detail for a closer's lead. Loads the reassignment-aware
// activity history via getLeadActivity (sanitized server-side), exposes the
// full sales-process form, and lets the closer record a conversation. All
// writes go through backend functions that enforce ownership and field
// whitelists. Nothing here sends outreach, books calls, or auto-marks won.
export default function LeadDetailSheet({ leadId, open, onClose, onSaved }) {
  const { toast } = useToast();
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [conv, setConv] = useState(EMPTY_CONV);
  const [savingConv, setSavingConv] = useState(false);

  const loadActivity = useCallback(async () => {
    if (!leadId) return;
    setLoading(true);
    try {
      const res = await base44.functions.invoke("getLeadActivity", { lead_id: leadId });
      const data = res?.data;
      if (!data?.ok) throw new Error(data?.error || "Could not load activity.");
      setActivity(data);
      const l = data.lead;
      setForm({
        status: l.status || "new_lead",
        next_follow_up: l.next_follow_up || "",
        next_task: l.next_task || "",
        next_action_owner: l.next_action_owner || "",
        last_contacted: l.last_contacted ? l.last_contacted.slice(0, 16) : "",
        contact_method: l.contact_method || "",
        person_spoken_with: l.person_spoken_with || "",
        call_status: l.call_status || "not_called",
        what_they_cared_about: l.what_they_cared_about || "",
        what_they_said: l.what_they_said || "",
        questions_objections: l.questions_objections || "",
        interest: l.interest || "unknown",
        demo_status: l.demo_status || "none",
        demo_at: l.demo_at ? l.demo_at.slice(0, 16) : "",
        demo_outcome: l.demo_outcome || "",
        offer_presented: l.offer_presented || "",
        offer_date: l.offer_date || "",
        notes: l.notes || "",
        won_date: l.won_date || "",
        lost_date: l.lost_date || "",
        lost_reason: l.lost_reason || "",
      });
    } catch (e) {
      toast({ title: "Failed", description: e?.message, variant: "destructive" });
    } finally { setLoading(false); }
  }, [leadId]);

  useEffect(() => { if (open && leadId) loadActivity(); }, [open, leadId, loadActivity]);

  const lead = activity?.lead || null;

  const save = async () => {
    setSaving(true);
    try {
      // datetime-local values have no timezone. Convert them in the browser,
      // where the user's local timezone is known, before sending them to the
      // backend. Empty strings are intentionally preserved so the backend can
      // clear optional date/date-time fields with $unset.
      const fields = { ...form };
      for (const key of ["last_contacted", "demo_at"]) {
        if (fields[key]) fields[key] = new Date(fields[key]).toISOString();
      }
      const res = await base44.functions.invoke("saveCloserLead", { lead_id: leadId, fields });
      const result = res?.data;
      if (!result?.ok) throw new Error(result?.error || "Save failed.");
      toast({ title: "Lead saved" });
      await onSaved?.();
      await loadActivity();
    } catch (e) {
      toast({ title: "Save failed", description: e?.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const recordConv = async () => {
    if (!conv.summary.trim()) {
      toast({ title: "Add a summary", description: "Describe what happened.", variant: "destructive" });
      return;
    }
    setSavingConv(true);
    try {
      const res = await base44.functions.invoke("recordCloserConversation", { lead_id: leadId, ...conv });
      const result = res?.data;
      if (!result?.ok) throw new Error(result?.error || "Could not record conversation.");
      toast({ title: "Conversation recorded" });
      setConv(EMPTY_CONV);
      await onSaved?.();
      await loadActivity();
    } catch (e) {
      toast({ title: "Failed", description: e?.message, variant: "destructive" });
    } finally { setSavingConv(false); }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose?.()}>
      <SheetContent side="right" className="bot-scrollbar flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="truncate">{lead?.business_name || "Lead"}</SheetTitle>
          <SheetDescription>
            {lead?.contact_name}
            {lead?.phone ? <span className="ml-2 inline-flex items-center gap-1"><Phone className="h-3 w-3" />{lead.phone}</span> : null}
            {lead?.email ? <span className="ml-2 inline-flex items-center gap-1"><Mail className="h-3 w-3" />{lead.email}</span> : null}
          </SheetDescription>
        </SheetHeader>

        {Number(lead?.estimated_value || 0) > 0 && <p className="text-sm text-gold">{money(lead.estimated_value)} estimated value</p>}

        {loading ? (
          <div className="flex h-40 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>
        ) : (
          <>
            <LeadSalesForm form={form} setForm={setForm} />
            <Button onClick={save} disabled={saving} className="w-full"><Save className="mr-1.5 h-4 w-4" /> {saving ? "Saving..." : "Save lead"}</Button>

            <hr className="border-border" />

            <div className="space-y-3">
              <h3 className="font-heading text-sm font-semibold text-gold">Record a conversation</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label>Channel</Label>
                  <Select value={conv.channel} onValueChange={(v) => setConv({ ...conv, channel: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{CHANNELS.map((c) => <SelectItem key={c} value={c}>{stageLabel(c)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Outcome</Label>
                  <Select value={conv.outcome} onValueChange={(v) => setConv({ ...conv, outcome: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{OUTCOMES.map((o) => <SelectItem key={o} value={o}>{stageLabel(o)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Who you spoke with</Label>
                <Input value={conv.person_spoken_with} onChange={(e) => setConv({ ...conv, person_spoken_with: e.target.value })} placeholder="Decision maker" />
              </div>
              <div className="space-y-1.5">
                <Label>Summary</Label>
                <Textarea rows={2} value={conv.summary} onChange={(e) => setConv({ ...conv, summary: e.target.value })} placeholder="What was discussed?" />
              </div>
              <div className="space-y-1.5">
                <Label>Next follow-up (optional)</Label>
                <Input type="date" value={conv.next_follow_up} onChange={(e) => setConv({ ...conv, next_follow_up: e.target.value })} />
              </div>
              <Button onClick={recordConv} disabled={savingConv} variant="outline" className="w-full">{savingConv ? "Recording..." : "Record conversation"}</Button>
            </div>

            <hr className="border-border" />

            <LeadActivityHistory
              conversations={activity?.conversations}
              assignmentHistory={activity?.assignment_history}
              stageHistory={activity?.stage_history}
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}