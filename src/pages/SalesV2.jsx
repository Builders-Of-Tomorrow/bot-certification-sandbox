import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import PageHeader from "@/components/bot/PageHeader";
import StandaloneAppHeader from "@/components/bot/StandaloneAppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { BriefcaseBusiness, Plus, Users, PhoneCall, CalendarCheck, Trash2, PackageOpen } from "lucide-react";
import { SALES_V2_MAIN_STAGES, SALES_V2_SIDE_STAGES, salesV2StageLabel } from "@/lib/salesV2";
import SalesV2CsvImport from "@/components/sales/SalesV2CsvImport";
import CloserSalesV2 from "@/components/salesv2/CloserSalesV2";
import SalesKitManager from "@/components/salesv2/SalesKitManager";
import { localDateStr } from "@/lib/salesV2Today";

const ALL_STAGES = [...SALES_V2_MAIN_STAGES, ...SALES_V2_SIDE_STAGES];
const EMPTY = { business_name: "", contact_name: "", phone: "", email: "", industry: "", location: "", website: "", owner_user_id: "", priority: "unscored", lead_source: "manual", estimated_value: "", notes: "" };

function AdminSalesV2() {
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const [leads, setLeads] = useState([]);
  const [closers, setClosers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [open, setOpen] = useState(false);
  const [kitOpen, setKitOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [conv, setConv] = useState({ channel: "phone", outcome: "conversation_had", person_spoken_with: "", summary: "", next_step: "", next_follow_up: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const rows = await base44.entities.SalesV2Lead.list("-updated_date", 300);
      setLeads(rows || []);
      if (admin) {
        const users = await base44.entities.User.list("full_name", 200);
        setClosers((users || []).filter((u) => u.role === "sales_closer"));
      }
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [admin]);

  const loadConversations = async (lead) => {
    setSelected(lead);
    const rows = await base44.entities.SalesV2Conversation.filter({ lead_id: lead.id }, "-occurred_at", 100);
    setConversations(rows || []);
  };

  const createLead = async (e) => {
    e.preventDefault(); setError("");
    if (!admin) return setError("Only an admin can create and assign V2 leads.");
    if (!form.business_name.trim() || !form.owner_user_id) return setError("Business name and assigned closer are required.");
    try {
      await base44.entities.SalesV2Lead.create({
        ...form,
        v2_key: crypto.randomUUID(),
        business_name: form.business_name.trim(), contact_name: form.contact_name.trim(),
        estimated_value: form.estimated_value === "" ? 0 : Number(form.estimated_value),
        stage: "assigned",
        assignment_history: [{ at: new Date().toISOString(), from_user_id: "", to_user_id: form.owner_user_id, by_user_id: user.id, reason: "Initial Sales V2 assignment" }],
        stage_history: [],
      });
      setForm(EMPTY); setOpen(false); await load();
    } catch (e2) { setError(e2?.message || "Could not create V2 lead."); }
  };

  const saveLead = async () => {
    if (!selected) return;
    setError("");
    const before = selected.stage;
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
      const normalized = { ...saved, _saved_stage: saved.stage, _reopen_reason: "", _deal_confirmation_reference: "" };
      setSelected(normalized); setLeads((prev) => prev.map((l) => l.id === saved.id ? saved : l));
    } catch (e2) {
      const message = e2?.data?.error || e2?.response?.data?.error || e2?.message || `Could not save ${before}.`;
      setError(message);
      setSelected((current) => current ? { ...current, stage: current._saved_stage || current.stage } : current);
    }
  };

  const recordConversation = async () => {
    if (!selected || !conv.summary.trim()) return setError("Add a conversation summary first.");
    try {
      const res = await base44.functions.invoke("recordSalesV2Conversation", { ...conv, lead_id: selected.id });
      const data = res?.data;
      if (!data?.ok) throw new Error(data?.error || "Could not record conversation.");
      setConv({ channel: "phone", outcome: "conversation_had", person_spoken_with: "", summary: "", next_step: "", next_follow_up: "" });
      await loadConversations({ ...data.lead, _saved_stage: data.lead.stage }); await load();
    } catch (e2) { setError(e2?.message || "Could not record conversation."); }
  };

  const deleteLead = async () => {
    if (!admin || !selected) return;
    const ok = window.confirm(`Delete ${selected.business_name}? This permanently removes this V2 lead and its activity history.`);
    if (!ok) return;
    setError("");
    try {
      const activity = await base44.entities.SalesV2Conversation.filter({ lead_id: selected.id }, "-occurred_at", 300);
      await Promise.all((activity || []).map((item) => base44.entities.SalesV2Conversation.delete(item.id)));
      await base44.entities.SalesV2Lead.delete(selected.id);
      setSelected(null);
      setConversations([]);
      await load();
    } catch (e2) { setError(e2?.message || "Could not delete V2 lead."); }
  };

  const groups = useMemo(() => Object.fromEntries(ALL_STAGES.map((s) => [s, leads.filter((l) => l.stage === s)])), [leads]);
  const due = leads.filter((l) => l.next_follow_up && l.next_follow_up <= localDateStr() && !["won", "lost"].includes(l.stage)).length;

  if (loading) return <div className="min-h-screen bg-background text-foreground"><StandaloneAppHeader pageLabel="Sales V2" /><div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div></div>;

  return <div className="min-h-screen bg-background text-foreground">
    <StandaloneAppHeader pageLabel="Sales V2" />
    <main className="mx-auto w-full max-w-[1560px] space-y-6 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
    <PageHeader eyebrow="Sales V2 · Clean Slate" title={admin ? "Sales Command" : "My Sales"} subtitle="New leads only. The legacy sales system is not loaded here.">
      {admin && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { setError(""); setOpen(true); }} className="bot-gradient-gold text-black"><Plus className="mr-1.5 h-4 w-4"/>New V2 lead</Button>
          <Button onClick={() => { setError(""); setKitOpen(true); }} variant="outline"><PackageOpen className="mr-1.5 h-4 w-4"/>Sales Kit</Button>
        </div>
      )}
    </PageHeader>
    {error && <div className="rounded-md border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">{error}</div>}
    <div className="grid grid-cols-3 gap-3"><div className="bot-card p-4"><Users className="h-5 w-5 text-gold"/><p className="mt-2 text-2xl font-semibold">{leads.length}</p><p className="text-xs text-muted-foreground">V2 leads</p></div><div className="bot-card p-4"><PhoneCall className="h-5 w-5 text-gold"/><p className="mt-2 text-2xl font-semibold">{leads.filter(l=>!["won","lost"].includes(l.stage)).length}</p><p className="text-xs text-muted-foreground">Active</p></div><div className="bot-card p-4"><CalendarCheck className="h-5 w-5 text-gold"/><p className="mt-2 text-2xl font-semibold">{due}</p><p className="text-xs text-muted-foreground">Follow-ups due</p></div></div>
    {leads.length === 0 ? <div className="space-y-4"><div className="bot-card p-8 text-center"><BriefcaseBusiness className="mx-auto h-8 w-8 text-gold"/><h2 className="mt-3 font-semibold">Sales V2 is empty</h2><p className="mt-1 text-sm text-muted-foreground">{admin ? "Create the first new lead and assign it to a closer." : "Your assigned V2 leads will appear here."}</p></div><SalesV2CsvImport onImported={load} /></div> :
      <div className="space-y-5">{ALL_STAGES.map(stage => groups[stage]?.length ? <section key={stage}><h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold">{salesV2StageLabel(stage)} · {groups[stage].length}</h2><div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{groups[stage].map(l => <button key={l.id} onClick={() => loadConversations({ ...l, _saved_stage: l.stage })} className="bot-card p-4 text-left hover:border-gold/40"><p className="font-semibold">{l.business_name}</p><p className="text-xs text-muted-foreground">{l.contact_name || "No contact"}{l.next_follow_up ? ` · follow-up ${l.next_follow_up}` : ""}</p></button>)}</div></section> : null)}</div>}

    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Create & assign V2 lead</DialogTitle></DialogHeader><form onSubmit={createLead} className="space-y-3"><Field label="Business name *"><Input value={form.business_name} onChange={e=>setForm({...form,business_name:e.target.value})}/></Field><div className="grid grid-cols-2 gap-2"><Field label="Contact"><Input value={form.contact_name} onChange={e=>setForm({...form,contact_name:e.target.value})}/></Field><Field label="Phone"><Input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></Field><Field label="Email"><Input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></Field><Field label="Estimated value"><Input type="number" min="0" value={form.estimated_value} onChange={e=>setForm({...form,estimated_value:e.target.value})}/></Field></div><Field label="Assign closer *"><ResponsiveSelect value={form.owner_user_id} onChange={v=>setForm({...form,owner_user_id:v})} placeholder="Choose closer" title="Assign closer" options={closers.map(c=>({value:c.id,label:c.full_name||c.email}))} /></Field><Field label="Notes"><Textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></Field><Button type="submit" className="w-full">Create & assign</Button></form></DialogContent></Dialog>

    <Dialog open={!!selected} onOpenChange={o=>{ if (!o) { setSelected(null); setError(""); } }}><DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{selected?.business_name || "V2 lead"}</DialogTitle></DialogHeader>{selected && <div className="space-y-5">
      {error && <div role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Stage"><ResponsiveSelect disabled={!admin && ["won","lost"].includes(selected._saved_stage)} value={selected.stage} onChange={v=>setSelected({...selected,stage:v})} title="Stage" options={ALL_STAGES.map(s=>({value:s,label:salesV2StageLabel(s)}))} /></Field>
        <Field label="Next follow-up"><Input type="date" value={selected.next_follow_up || ""} onChange={e=>setSelected({...selected,next_follow_up:e.target.value})}/></Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Demo status"><ResponsiveSelect value={selected.demo_status || "none"} onChange={v=>setSelected({...selected,demo_status:v})} title="Demo status" options={["none","booked","completed","no_show","cancelled"].map(x=>({value:x,label:x.replace(/_/g," ")}))} /></Field>
        <Field label="Demo at"><Input type="datetime-local" value={selected.demo_at ? selected.demo_at.slice(0,16) : ""} onChange={e=>setSelected({...selected,demo_at:e.target.value})}/></Field>
      </div>
      {selected.stage === "won" && selected._saved_stage !== "won" && <Field label="Deal confirmation / reference *"><Input value={selected._deal_confirmation_reference || ""} onChange={e=>setSelected({...selected,_deal_confirmation_reference:e.target.value})} placeholder="Signed proposal, verbal yes, contract reference..."/></Field>}
      {admin && ["won","lost"].includes(selected._saved_stage) && selected.stage !== selected._saved_stage && <Field label="Reopen reason *"><Input value={selected._reopen_reason || ""} onChange={e=>setSelected({...selected,_reopen_reason:e.target.value})} placeholder="Why this closed lead is being reopened"/></Field>}
      <Field label="Next task"><Input value={selected.next_task || ""} onChange={e=>setSelected({...selected,next_task:e.target.value})}/></Field>
      <Field label="Shared notes"><Textarea rows={3} value={selected.notes || ""} onChange={e=>setSelected({...selected,notes:e.target.value})}/></Field>
      <Button onClick={saveLead} className="w-full">Save lead</Button>
      {admin && <Button variant="destructive" onClick={deleteLead} className="w-full"><Trash2 className="mr-1.5 h-4 w-4"/>Delete V2 lead</Button>}
      <hr className="border-border"/>
      <h3 className="text-sm font-semibold text-gold">Record activity</h3>
      <div className="grid grid-cols-2 gap-2"><Field label="Channel"><ResponsiveSelect value={conv.channel} onChange={v=>setConv({...conv,channel:v})} title="Channel" options={["phone","email","sms","video","in_person","other"].map(x=>({value:x,label:x.replace(/_/g," ")}))} /></Field><Field label="Outcome"><ResponsiveSelect value={conv.outcome} onChange={v=>setConv({...conv,outcome:v})} title="Outcome" options={["no_answer","voicemail","conversation_had","follow_up_scheduled","not_interested","successful_commitment"].map(x=>({value:x,label:x.replace(/_/g," ")}))} /></Field></div>
      <Field label="Summary"><Textarea rows={2} value={conv.summary} onChange={e=>setConv({...conv,summary:e.target.value})}/></Field>
      <div className="grid grid-cols-2 gap-2"><Field label="Next step"><Input value={conv.next_step} onChange={e=>setConv({...conv,next_step:e.target.value})}/></Field><Field label="Follow-up"><Input type="date" value={conv.next_follow_up} onChange={e=>setConv({...conv,next_follow_up:e.target.value})}/></Field></div>
      <Button variant="outline" onClick={recordConversation} className="w-full">Record activity</Button>
      <hr className="border-border"/>
      <div className="space-y-2"><h3 className="text-sm font-semibold">Activity history</h3>{conversations.length ? conversations.map(c=><div key={c.id} className="rounded-md border border-border p-3"><p className="text-xs text-gold">{c.channel} · {c.outcome}</p><p className="mt-1 text-sm">{c.summary}</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(c.occurred_at).toLocaleString()}</p></div>) : <p className="text-xs text-muted-foreground">No activity yet.</p>}</div>
      <div className="space-y-2"><h3 className="text-sm font-semibold">Stage history</h3>{selected.stage_history?.length ? [...selected.stage_history].sort((a,b)=>String(b.at).localeCompare(String(a.at))).map((h,i)=><div key={`${h.at}-${i}`} className="rounded-md border border-border p-3"><p className="text-xs"><span className="text-muted-foreground">{salesV2StageLabel(h.from_stage)} → </span><span className="text-gold">{salesV2StageLabel(h.to_stage)}</span></p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(h.at).toLocaleString()} · {h.by_name || h.by_user_id || "Unknown"}{h.reason ? ` · ${h.reason}` : ""}</p></div>) : <p className="text-xs text-muted-foreground">No stage changes yet.</p>}</div>
    </div>}</DialogContent></Dialog>
      <SalesKitManager open={kitOpen} onClose={() => setKitOpen(false)} />
    </main>
  </div>;
}

function Field({ label, children }) { return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>; }

export default function SalesV2() {
  const { user } = useAuth();
  if (user?.role === "sales_closer") return <CloserSalesV2 />;
  return <AdminSalesV2 />;
}