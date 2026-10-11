import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import StatTile from "@/components/bot/StatTile";
import StatusBadge, { toneForStatus } from "@/components/bot/StatusBadge";
import EmptyState from "@/components/bot/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ResponsiveSelect from "@/components/ui/responsive-select";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { money } from "@/lib/bot-utils";
import { Users, PhoneCall, CalendarCheck, Trophy, Plus, Pencil, Trash2, Upload, UserPlus, RefreshCw, AlertCircle } from "lucide-react";
import ImportLeadsDialog from "@/components/leadsheet/ImportLeadsDialog";
import AssignLeadSheet from "@/components/sales/AssignLeadSheet";
import TeamOverview from "@/components/sales/TeamOverview";
import KanbanBoard from "@/components/pipeline/KanbanBoard";
import { useModuleEnabled } from "@/lib/useModuleEnabled";
import DisabledModuleNotice from "@/components/bot/DisabledModuleNotice";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";

const STAGES = ["new_lead", "qualified", "ready_to_call", "contacted", "follow_up", "discovery", "proposal", "negotiation", "won", "lost"];
const DEMOS = ["none", "booked", "completed", "no_show", "cancelled"];
const ONBOARDING = ["not_started", "invited", "in_progress", "waiting_on_customer", "complete"];
const EMPTY = { business_name: "", contact_name: "", email: "", phone: "", status: "new_lead", lead_source: "manual", last_contacted: "", next_follow_up: "", estimated_value: "", demo_status: "none", demo_at: "", onboarding_status: "not_started", recurring_customer: false, recurring_revenue: "", notes: "" };

export default function Pipeline() {
  const { user } = useAuth();
  const admin = isAdmin(user);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [leads, setLeads] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [assignLeadId, setAssignLeadId] = useState(null);
  const [view, setView] = useState("pipeline");
  const enabled = useModuleEnabled("pipeline");
  const pendingMovesRef = useRef(new Set());
  const optimisticMove = useCallback((leadId, newStatus) => {
    pendingMovesRef.current.add(leadId);
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)));
  }, []);
  const rollbackMove = useCallback((leadId, prevStatus) => {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: prevStatus } : l)));
  }, []);
  const onMoveSettled = useCallback((leadId) => {
    pendingMovesRef.current.delete(leadId);
  }, []);

  const load = async () => {
    try {
      const p = await getActiveBusinessProfile();
      setProfile(p);
      if (!p) return setLeads([]);
      const rows = await base44.entities.Lead.filter({ business_profile_id: p.id, is_sample: false }, "-created_date", 300);
      setLeads((prev) => {
        const pending = new Map(
          prev.filter((l) => pendingMovesRef.current.has(l.id)).map((l) => [l.id, l.status])
        );
        return (rows || []).map((item) =>
          pending.has(item.id) ? { ...item, status: pending.get(item.id) } : item
        );
      });
    } finally { setLoading(false); }
  };

  const { refreshing, pullDistance, refreshError } = usePullToRefresh(load, {
    getScrollElement: () => document.getElementById("main-content"),
  });

  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const stats = useMemo(() => ({
    active: leads.filter((l) => !["won", "lost"].includes(l.status)).length,
    followups: leads.filter((l) => l.next_follow_up && l.next_follow_up <= today && !["won", "lost"].includes(l.status)).length,
    demos: leads.filter((l) => l.demo_status === "booked").length,
    won: leads.filter((l) => l.status === "won").length
  }), [leads, today]);

  const startNew = () => { setEditing(null); setForm(EMPTY); setSaveError(""); setOpen(true); };
  const startEdit = (lead) => {
    setEditing(lead);
    setSaveError("");
    setForm({
      business_name: lead.business_name || "", contact_name: lead.contact_name || "", email: lead.email || "", phone: lead.phone || "",
      status: lead.status || "new_lead", lead_source: lead.lead_source || "manual", last_contacted: lead.last_contacted ? String(lead.last_contacted).slice(0, 16) : "", next_follow_up: lead.next_follow_up || "", estimated_value: lead.estimated_value ?? "",
      demo_status: lead.demo_status || "none", demo_at: lead.demo_at ? String(lead.demo_at).slice(0, 16) : "", onboarding_status: lead.onboarding_status || "not_started", recurring_customer: !!lead.recurring_customer, recurring_revenue: lead.recurring_revenue ?? "", notes: lead.notes || ""
    });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!profile || !form.business_name.trim() || (!editing && !form.contact_name.trim()) || (!form.email.trim() && !form.phone.trim())) {
      setSaveError("Business name and a phone or email are required. A contact name is required for new prospects.");
      return;
    }
    setSaveError("");
    setSaving(true);
    try {
      const customerStatus = form.status === "won" ? "active" : form.status === "lost" ? "inactive" : "prospect";
      const payload = {
        business_profile_id: profile.id,
        business_name: form.business_name.trim(),
        contact_name: form.contact_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        status: form.status,
        lead_source: form.lead_source.trim() || "manual",
        last_contacted: form.last_contacted ? new Date(form.last_contacted).toISOString() : undefined,
        next_follow_up: form.next_follow_up || undefined,
        estimated_value: form.estimated_value === "" ? 0 : Number(form.estimated_value),
        demo_status: form.demo_status,
        demo_at: form.demo_at ? new Date(form.demo_at).toISOString() : undefined,
        onboarding_status: form.onboarding_status,
        recurring_customer: !!form.recurring_customer,
        recurring_revenue: form.recurring_revenue === "" ? 0 : Number(form.recurring_revenue),
        notes: form.notes,
        customer_status: customerStatus,
        is_sample: false,
        ...(form.status === "won" && !editing?.won_date ? { won_date: today } : {}),
        ...(form.status === "lost" && !editing?.lost_date ? { lost_date: today } : {})
      };
      const res = await base44.functions.invoke("saveClientLead", { ...(editing ? { lead_id: editing.id } : {}), fields: payload });
      if (res?.data?.error) throw new Error(res.data.error);
      setOpen(false); setEditing(null); setForm(EMPTY); await load();
    } catch (err) {
      setSaveError(err?.message || "Could not save the prospect. Try again.");
    } finally { setSaving(false); }
  };

  const remove = async (lead) => {
    if (!window.confirm(`Delete ${lead.business_name || lead.contact_name} from the pipeline?`)) return;
    await base44.entities.Lead.delete(lead.id);
    await load();
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  return (
    <div className="space-y-6">
      {(pullDistance > 0 || refreshing || refreshError) && (
        <div className="fixed left-1/2 top-2 z-50 -translate-x-1/2 md:hidden" role="status">
          <div className={`flex items-center gap-1.5 rounded-full border bg-black/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur ${refreshError ? "border-red-500/40 text-red-300" : "border-gold/40 text-gold"}`}>
            {refreshError ? (
              <><AlertCircle className="h-3 w-3" /> Refresh failed</>
            ) : (
              <><RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />{refreshing ? "Refreshing…" : "Pull to refresh"}</>
            )}
          </div>
        </div>
      )}
      <PageHeader eyebrow="Sales Pipeline" title="Prospects & customers" subtitle="The live sales data BOT uses to prioritize follow-ups, demos, conversion opportunities and onboarding blockers.">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={startNew} disabled={!enabled} className="bot-gradient-gold text-black"><Plus className="mr-1.5 h-4 w-4" /> Add prospect</Button>
          <Button variant="outline" disabled={!enabled} onClick={() => setImportOpen(true)}><Upload className="mr-1.5 h-4 w-4" /> Import CSV</Button>
          <Link to="/leads/new"><Button variant="outline" disabled={!enabled}>New lead sheet</Button></Link>
        </div>
      </PageHeader>
      {!enabled && <DisabledModuleNotice moduleId="pipeline" />}

      <div className="flex gap-1 rounded-md border border-border p-1 w-fit">
        <button onClick={() => setView("pipeline")} className={`rounded px-3 py-1 text-xs font-medium ${view === "pipeline" ? "bg-gold/10 text-gold" : "text-muted-foreground hover:text-foreground"}`}>Pipeline</button>
        {admin && <button onClick={() => setView("team")} className={`rounded px-3 py-1 text-xs font-medium ${view === "team" ? "bg-gold/10 text-gold" : "text-muted-foreground hover:text-foreground"}`}>Team overview</button>}
        <button onClick={() => setView("kanban")} className={`rounded px-3 py-1 text-xs font-medium ${view === "kanban" ? "bg-gold/10 text-gold" : "text-muted-foreground hover:text-foreground"}`}>Kanban</button>
      </div>

      {view === "pipeline" && (
      <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Active prospects" value={stats.active} icon={Users} accent />
        <StatTile label="Follow-ups due" value={stats.followups} icon={PhoneCall} accent={stats.followups > 0} />
        <StatTile label="Demos booked" value={stats.demos} icon={CalendarCheck} />
        <StatTile label="Customers won" value={stats.won} icon={Trophy} />
      </div>

      {leads.length ? <div className="space-y-3">
        {leads.map((lead) => (
          <div key={lead.id} className="bot-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-sm font-semibold">{lead.business_name || lead.contact_name}</h3>
                  <StatusBadge tone={toneForStatus(lead.status)}>{String(lead.status || "new_lead").replace(/_/g, " ")}</StatusBadge>
                  {lead.demo_status === "booked" && <StatusBadge tone="gold">demo booked</StatusBadge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{lead.contact_name} · {lead.email}{lead.phone ? ` · ${lead.phone}` : ""}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {lead.next_follow_up && <StatusBadge tone={lead.next_follow_up <= today && !["won", "lost"].includes(lead.status) ? "red" : "slate"}>follow-up {lead.next_follow_up}</StatusBadge>}
                  {Number(lead.estimated_value || 0) > 0 && <StatusBadge tone="gold">{money(lead.estimated_value)} est.</StatusBadge>}
                  {lead.onboarding_status && lead.onboarding_status !== "not_started" && <StatusBadge tone="slate">onboarding {lead.onboarding_status.replace(/_/g, " ")}</StatusBadge>}
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Link to={`/leads/${lead.id}`}><Button variant="outline" size="sm">Open</Button></Link>
                {admin && <Button variant="outline" size="sm" onClick={() => setAssignLeadId(lead.id)}><UserPlus className="mr-1.5 h-3.5 w-3.5" /> Assign</Button>}
                <Button variant="outline" size="sm" onClick={() => startEdit(lead)}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>
                <Button variant="ghost" size="sm" onClick={() => remove(lead)} className="text-muted-foreground hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div> : <EmptyState icon={Users} title="No prospects yet" description="Add the businesses you contact. BOT will use follow-up dates, stage, demos and value to decide what deserves attention next." action={<Button onClick={startNew} className="bot-gradient-gold text-black">Add first prospect</Button>} />}
      </>
      )}
      {admin && view === "team" && <TeamOverview leads={leads} onAssign={setAssignLeadId} />}

      {view === "kanban" && (
        leads.length ? <KanbanBoard leads={leads} onMoved={load} onOptimisticMove={optimisticMove} onRollback={rollbackMove} onMoveSettled={onMoveSettled} /> : <EmptyState icon={Users} title="No prospects yet" description="Add prospects to see them on the Kanban board." action={<Button onClick={startNew} className="bot-gradient-gold text-black">Add first prospect</Button>} />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-xl overflow-x-hidden overflow-y-auto p-4 sm:max-h-[90vh] sm:p-6">
          <DialogHeader><DialogTitle>{editing ? "Edit prospect" : "Add prospect"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="min-w-0 space-y-4">
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Business name *</Label><Input required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} placeholder="Company" /></div>
              <div className="space-y-1.5"><Label>Contact name{editing ? "" : " *"}</Label><Input required={!editing} value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} placeholder="Decision maker" /></div>
              <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email or phone required" /></div>
              <div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Email or phone required" /></div>
              <div className="space-y-1.5"><Label>Pipeline stage</Label><ResponsiveSelect value={form.status} onChange={(v) => setForm({ ...form, status: v })} title="Pipeline stage" options={STAGES.map((s) => ({ value: s, label: s.replace(/_/g, " ") }))} /></div>
              <div className="space-y-1.5"><Label>Lead source</Label><Input value={form.lead_source} onChange={(e) => setForm({ ...form, lead_source: e.target.value })} placeholder="cold call, referral, website…" /></div>
              <div className="space-y-1.5"><Label>Estimated value</Label><Input type="number" min="0" value={form.estimated_value} onChange={(e) => setForm({ ...form, estimated_value: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Last contacted</Label><Input type="datetime-local" value={form.last_contacted} onChange={(e) => setForm({ ...form, last_contacted: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Next follow-up</Label><Input type="date" value={form.next_follow_up} onChange={(e) => setForm({ ...form, next_follow_up: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Demo status</Label><ResponsiveSelect value={form.demo_status} onChange={(v) => setForm({ ...form, demo_status: v })} title="Demo status" options={DEMOS.map((s) => ({ value: s, label: s.replace(/_/g, " ") }))} /></div>
              <div className="space-y-1.5"><Label>Onboarding</Label><ResponsiveSelect value={form.onboarding_status} onChange={(v) => setForm({ ...form, onboarding_status: v })} title="Onboarding" options={ONBOARDING.map((s) => ({ value: s, label: s.replace(/_/g, " ") }))} /></div>
              <div className="space-y-1.5"><Label>Demo time</Label><Input type="datetime-local" value={form.demo_at} onChange={(e) => setForm({ ...form, demo_at: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Recurring revenue</Label><Input type="number" min="0" value={form.recurring_revenue} onChange={(e) => setForm({ ...form, recurring_revenue: e.target.value })} placeholder="Monthly CAD" /></div>
              <label className="flex min-h-[44px] items-center gap-3 rounded-lg border border-white/10 px-3 py-2 text-sm">
                <input type="checkbox" checked={form.recurring_customer} onChange={(e) => setForm({ ...form, recurring_customer: e.target.checked })} className="h-4 w-4" />
                Recurring customer
              </label>
            </div>
            <div className="space-y-1.5"><Label>Notes</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Interest, objections, what to follow up on…" /></div>
            {saveError && <p role="alert" className="text-sm text-alert">{saveError}</p>}
            <div className="sticky bottom-0 -mx-4 mt-2 flex flex-col-reverse gap-2 bg-background/95 px-4 pb-3 pt-2 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:bg-transparent sm:px-0 sm:pb-0 sm:backdrop-blur-none"><Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" className="w-full sm:w-auto" disabled={saving}>{saving ? "Saving…" : "Save"}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <ImportLeadsDialog open={importOpen} onOpenChange={setImportOpen} profileId={profile?.id} onImported={load} />
      {admin && <AssignLeadSheet leadId={assignLeadId} open={!!assignLeadId} onOpenChange={(o) => !o && setAssignLeadId(null)} onAssigned={load} />}
    </div>
  );
}
