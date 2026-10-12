import React, { useEffect, useState } from "react";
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
import { money, pct, isOnboardingMission } from "@/lib/bot-utils";
import { Rocket, Check, Pause, Play, ArrowRight, ClipboardCheck, Eye, Sparkles } from "lucide-react";
import { useModuleEnabled } from "@/lib/useModuleEnabled";
import DisabledModuleNotice from "@/components/bot/DisabledModuleNotice";
import ShadowModePanel from "@/components/bot/ShadowModePanel";
import { useAuth } from "@/lib/AuthContext";

const DEMO_MISSION_ID = "6ac4bd41c428b5f179a88b3e";

const EMPTY_OUTCOME = { leads_created: "", bookings_created: "", customers_created: "", revenue_attributed: "", revenue_influenced: "", cost: "", hours_saved: "", outcome_notes: "" };

export default function Missions() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [missions, setMissions] = useState([]);
  const [onboardingMission, setOnboardingMission] = useState(null);
  const [running, setRunning] = useState(null);
  const [outcomeMission, setOutcomeMission] = useState(null);
  const [outcome, setOutcome] = useState(EMPTY_OUTCOME);
  const [savingOutcome, setSavingOutcome] = useState(false);
  const [error, setError] = useState("");
  const [shadowMission, setShadowMission] = useState(null);
  const [shadowActions, setShadowActions] = useState([]);
  const [shadowLoading, setShadowLoading] = useState(false);
  const enabled = useModuleEnabled("missions");
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const load = async () => {
    try {
      const p = await getActiveBusinessProfile();
      setProfile(p);
      if (!p) { setMissions([]); setOnboardingMission(null); return; }
      const [rows, onboarding] = await Promise.all([
        base44.entities.Mission.filter({ business_profile_id: p.id, is_sample: false }, "-created_date", 100),
        base44.entities.Mission.filter({ business_profile_id: p.id, name: "Complete onboarding" }, "-created_date", 1),
      ]);
      // Setup guidance has no execution controls and never contributes to mission metrics.
      setOnboardingMission(onboarding?.[0] || null);
      setMissions((rows || []).filter((m) => !isOnboardingMission(m)));
    } catch (e) {
      setError(e?.message || "Could not load missions.");
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const run = async (m) => {
    if (!enabled) return;
    setRunning(m.id); setError("");
    try {
      const res = await base44.functions.invoke("runMission", { mission_id: m.id });
      if (res?.data?.error) throw new Error(res.data.error);
      await load();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not start mission.");
    } finally { setRunning(null); }
  };

  const setStatus = async (m, status) => {
    setError("");
    try {
      const res = await base44.functions.invoke("transitionMission", { mission_id: m.id, status });
      if (res?.data?.error) throw new Error(res.data.error);
      await load();
    }
    catch (e) { setError(e?.message || "Could not update mission."); }
  };

  const openShadow = async (m) => {
    setShadowMission(m);
    setShadowActions([]);
    setShadowLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("runShadowExecution", { mission_id: m.id });
      if (res?.data?.error) throw new Error(res.data.error);
      setShadowActions(res?.data?.shadow_actions || []);
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not run shadow execution.");
    } finally {
      setShadowLoading(false);
    }
  };

  const reloadShadow = async () => {
    if (!shadowMission) return;
    try {
      const res = await base44.entities.ShadowAction.filter(
        { mission_id: shadowMission.id, business_profile_id: shadowMission.business_profile_id },
        "-created_date",
        50
      );
      setShadowActions(res || []);
    } catch (_) {}
  };

  const openOutcome = (m) => { setOutcomeMission(m); setOutcome(EMPTY_OUTCOME); setError(""); };
  const recordOutcome = async (e) => {
    e.preventDefault();
    if (!outcomeMission) return;
    setSavingOutcome(true); setError("");
    try {
      const payload = { mission_id: outcomeMission.id };
      for (const key of ["leads_created", "bookings_created", "customers_created", "revenue_attributed", "revenue_influenced", "cost", "hours_saved"]) {
        payload[key] = Number(outcome[key] || 0);
      }
      payload.outcome_notes = outcome.outcome_notes;
      const res = await base44.functions.invoke("recordOutcome", payload);
      if (res?.data?.error) throw new Error(res.data.error);
      setOutcomeMission(null); setOutcome(EMPTY_OUTCOME); await load();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not record outcome.");
    } finally { setSavingOutcome(false); }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  const active = missions.filter((m) => !isOnboardingMission(m) && ["approved", "planning", "running", "monitoring", "awaiting_approval"].includes(m.status));
  const awaiting = missions.filter((m) => !isOnboardingMission(m) && m.status === "awaiting_approval");
  const done = missions.filter((m) => !isOnboardingMission(m) && ["completed", "partially_successful"].includes(m.status));
  const failed = missions.filter((m) => !isOnboardingMission(m) && ["failed", "cancelled", "rolled_back"].includes(m.status));
  const projectedValue = missions.reduce((s, m) => s + (Number(m.expected_value || 0) - Number(m.expected_cost || 0)), 0);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Mission Control" title="Missions" subtitle="Turn a recommendation into controlled execution, then record the measured result so BOT can learn." />
      {!enabled && <DisabledModuleNotice moduleId="missions" />}
      {isAdmin && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-gold/30 bg-gold/5 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 shrink-0 text-gold" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-gold">Golden Demo</p>
              <p className="text-xs text-muted-foreground truncate">Show prospects a complete mission story — isolated demo data, no production records.</p>
            </div>
          </div>
          <Button asChild size="sm" className="bot-gradient-gold text-black shrink-0">
            <Link to={`/missions/${DEMO_MISSION_ID}/story?demo=true`}>Open Demo</Link>
          </Button>
        </div>
      )}
      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatTile label="Active" value={active.length} icon={Rocket} accent />
        <StatTile label="Awaiting approval" value={awaiting.length} icon={ArrowRight} />
        <StatTile label="Completed" value={done.length} sub={`${failed.length} failed/rolled back`} icon={Check} />
        <StatTile label="Projected net value" value={money(projectedValue)} icon={ArrowRight} />
      </div>

      {onboardingMission && (
        <section className="bot-card p-5" aria-label="Business onboarding">
          <h2 className="font-heading text-base font-semibold">Complete your Business Twin</h2>
          <p className="mt-2 text-sm text-muted-foreground">Your setup is saved. Add customer, sales, operating and approval details so BOT can understand your business.</p>
          <Button asChild className="mt-4 bot-gradient-gold text-black">
            <Link to="/business-twin">Continue onboarding</Link>
          </Button>
        </section>
      )}

      {missions.length ? (
        <div className="space-y-4">
          {missions.map((m) => (
            <div key={m.id} className="bot-card p-5 animate-fade-in">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-base font-semibold tracking-tight">{m.name}</h3>
                    <StatusBadge tone={toneForStatus(m.status)}>{String(m.status).replace(/_/g, " ")}</StatusBadge>
                    <StatusBadge tone={toneForStatus(m.risk_level)}>{m.risk_level} risk</StatusBadge>
                    {m.approval_required && <StatusBadge tone="amber">approval controlled</StatusBadge>}
                  </div>
                  {m.goal && <p className="mt-1.5 text-sm text-muted-foreground">{m.goal}</p>}
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <StatusBadge tone="gold">{money(m.expected_value)} estimated value</StatusBadge>
                    <StatusBadge tone="slate">{money(m.actual_cost)} actual / {money(m.expected_cost)} est. cost</StatusBadge>
                    <StatusBadge tone="slate">{pct(m.confidence)} confidence</StatusBadge>
                    {m.deadline && <StatusBadge tone="slate">due {m.deadline}</StatusBadge>}
                  </div>
                  <div className="mt-3">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5"><div className="h-full bot-gradient-gold" style={{ width: `${Math.min(100, m.progress || m.progress_percent || 0)}%` }} /></div>
                    <p className="mt-1.5 text-xs text-muted-foreground">{m.progress || m.progress_percent || 0}% · {m.success_condition || "Record a measurable outcome when complete."}</p>
                  </div>
                  {m.outcome && <p className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-xs text-muted-foreground"><span className="text-foreground">Outcome:</span> {m.outcome}</p>}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild size="sm" className="bot-gradient-gold text-black">
                    <Link to={`/missions/${m.id}/story`}>Story</Link>
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => openShadow(m)} className="border-gold/40 text-gold hover:bg-gold/10">
                    <Eye className="mr-1.5 h-3.5 w-3.5" />Shadow Mode
                  </Button>
                  {m.status === "awaiting_approval" && <Button asChild size="sm" className="bot-gradient-gold text-black"><Link to="/approvals">Review approval</Link></Button>}
                  {["approved", "planning"].includes(m.status) && <Button size="sm" onClick={() => run(m)} disabled={running === m.id || !enabled} className="bot-gradient-gold text-black"><Play className="mr-1.5 h-3.5 w-3.5" />{running === m.id ? "Planning…" : "Start mission"}</Button>}
                  {["running", "monitoring"].includes(m.status) && <Button size="sm" onClick={() => openOutcome(m)}><ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />Record outcome</Button>}
                  {["approved", "running", "monitoring", "planning"].includes(m.status) && <Button variant="outline" size="sm" onClick={() => setStatus(m, "cancelled")}><Pause className="mr-1.5 h-3.5 w-3.5" />Pause</Button>}
                  {m.status === "cancelled" && <Button variant="outline" size="sm" onClick={() => setStatus(m, "approved")}><Play className="mr-1.5 h-3.5 w-3.5" />Resume</Button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={Rocket} title="No real missions yet" description="Run Opportunity Radar, then launch the best recommendation as a mission." action={<Button asChild className="bot-gradient-gold text-black"><Link to="/opportunities">Open Opportunity Radar</Link></Button>} />
      )}

      <Dialog open={!!outcomeMission} onOpenChange={(open) => !open && setOutcomeMission(null)}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader><DialogTitle>Record measured outcome</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Enter only results you can support. BOT keeps estimated value separate from these actual measurements.</p>
          {!isAdmin && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              These figures are saved as <span className="font-semibold">owner-reported (unverified)</span>. They appear in your Proof Ledger but don't count toward verified value or Trust until an admin or a connected system confirms them.
            </div>
          )}
          {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</div>}
          <form onSubmit={recordOutcome} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                ["leads_created", "Leads created"], ["bookings_created", "Bookings created"], ["customers_created", "Customers won"],
                ["revenue_attributed", "Revenue attributed (CAD)"], ["revenue_influenced", "Revenue influenced (CAD)"], ["cost", "Actual cost (CAD)"], ["hours_saved", "Hours saved"]
              ].map(([key, label]) => <div key={key} className="space-y-1.5"><Label>{label}</Label><Input type="number" min="0" step="any" value={outcome[key]} onChange={(e) => setOutcome({ ...outcome, [key]: e.target.value })} /></div>)}
            </div>
            <div className="space-y-1.5"><Label>Outcome notes</Label><Textarea rows={4} value={outcome.outcome_notes} onChange={(e) => setOutcome({ ...outcome, outcome_notes: e.target.value })} placeholder="What actually happened? Include the evidence you used." /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOutcomeMission(null)}>Cancel</Button><Button type="submit" disabled={savingOutcome}>{savingOutcome ? "Recording…" : "Record outcome"}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Shadow Mode Dialog */}
      <Dialog open={!!shadowMission} onOpenChange={(open) => { if (!open) { setShadowMission(null); setShadowActions([]); } }}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto bot-scrollbar">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-gold" />
              Shadow Mode — {shadowMission?.name || ""}
            </DialogTitle>
          </DialogHeader>
          {shadowLoading ? (
            <div className="flex h-32 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
            </div>
          ) : (
            <ShadowModePanel
              missionId={shadowMission?.id}
              shadowActions={shadowActions}
              onEvaluated={reloadShadow}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}