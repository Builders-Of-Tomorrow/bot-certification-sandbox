import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import StatTile from "@/components/bot/StatTile";
import StatusBadge, { toneForStatus } from "@/components/bot/StatusBadge";
import EmptyState from "@/components/bot/EmptyState";
import { Button } from "@/components/ui/button";
import { money, pct, scoreTone, isProductionOpportunity } from "@/lib/bot-utils";
import { Radar, Filter, ArrowRight, Sparkles, RefreshCw, Eye } from "lucide-react";
import { useModuleEnabled } from "@/lib/useModuleEnabled";
import DisabledModuleNotice from "@/components/bot/DisabledModuleNotice";

const CATEGORIES = ["all", "sales", "marketing", "seo", "reputation", "competitive", "website", "operations", "financial"];

export default function Opportunities() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [opps, setOpps] = useState([]);
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [launching, setLaunching] = useState(null);
  const [error, setError] = useState("");
  const enabled = useModuleEnabled("opportunity_radar");

  const load = async () => {
    try {
      const p = await getActiveBusinessProfile();
      setProfile(p);
      if (!p) return setOpps([]);
      const rows = await base44.entities.Opportunity.filter({ business_profile_id: p.id, is_sample: false }, "-opportunity_score", 100);
      setOpps((rows || []).filter(isProductionOpportunity));
    } catch (e) {
      setError(e?.message || "Could not load opportunities.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const scan = async () => {
    if (!profile || !enabled) return;
    setScanning(true); setError("");
    try {
      const res = await base44.functions.invoke("opportunityEngine", { business_profile_id: profile.id });
      if (res?.data?.error) throw new Error(res.data.error);
      await load();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Opportunity scan failed.");
    } finally { setScanning(false); }
  };

  const launch = async (opportunity) => {
    if (!enabled) return;
    setLaunching(opportunity.id); setError("");
    try {
      const res = await base44.functions.invoke("createMissionFromOpportunity", { opportunity_id: opportunity.id });
      if (res?.data?.error) throw new Error(res.data.error);
      await load();
      navigate("/missions");
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not create mission.");
    } finally { setLaunching(null); }
  };

  const visible = useMemo(() => filter === "all" ? opps : opps.filter((o) => o.category === filter), [opps, filter]);

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  const totalValue = opps.reduce((s, o) => s + Number(o.estimated_revenue_impact || 0), 0);
  const urgent = opps.filter((o) => o.urgency === "high" || o.urgency === "critical").length;
  const highConf = opps.filter((o) => Number(o.confidence || o.confidence_score || 0) >= 80).length;
  const top = opps[0] || null;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Opportunity Radar" title="What should we do next?" subtitle="BOT ranks real business opportunities using the Business Twin, pipeline, follow-ups, tasks, mission history and measured proof.">
        <Button onClick={scan} disabled={!profile || scanning || !enabled} className="bot-gradient-gold text-black">
          <RefreshCw className={`mr-1.5 h-4 w-4 ${scanning ? "animate-spin" : ""}`} /> {scanning ? "Scanning…" : "Scan business"}
        </Button>
      </PageHeader>
      {!enabled && <DisabledModuleNotice moduleId="opportunity_radar" />}

      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatTile label="Potential value" value={money(totalValue)} icon={Radar} accent />
        <StatTile label="High-confidence" value={highConf} sub="≥80% confidence" icon={Sparkles} />
        <StatTile label="Urgent" value={urgent} sub="high / critical" icon={ArrowRight} />
        <StatTile label="Top score" value={top ? Math.round(top.opportunity_score || 0) : "—"} sub={top?.title || "No scan yet"} />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <Filter className="h-4 w-4 shrink-0 text-muted-foreground" />
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => setFilter(c)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs capitalize transition-colors ${filter === c ? "border-gold/40 bg-gold/10 text-gold" : "border-white/10 text-muted-foreground hover:text-foreground"}`}>
            {c}
          </button>
        ))}
      </div>

      {visible.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((o) => {
            const alreadyLaunched = o.status === "mission_created" || (o.mission_status && o.mission_status !== "none");
            return (
              <div key={o.id} className="bot-card p-5 animate-fade-in">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{o.category}</p>
                    <h3 className="mt-1 font-heading text-base font-semibold tracking-tight">{o.title}</h3>
                  </div>
                  <StatusBadge tone={scoreTone(o.opportunity_score)}>{Math.round(o.opportunity_score || 0)}</StatusBadge>
                </div>
                {o.description && <p className="mt-2 text-sm text-muted-foreground">{o.description}</p>}
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <StatusBadge tone="gold">{money(o.estimated_revenue_impact)} potential</StatusBadge>
                  <StatusBadge tone="slate">{money(o.estimated_cost)} cost</StatusBadge>
                  <StatusBadge tone={toneForStatus(o.urgency)}>{o.urgency} urgency</StatusBadge>
                  <StatusBadge tone={toneForStatus(o.risk_level)}>{o.risk_level} risk</StatusBadge>
                  <StatusBadge tone="slate">{pct(o.confidence || o.confidence_score)} confidence</StatusBadge>
                  {o.approval_required && <StatusBadge tone="amber">approval needed</StatusBadge>}
                </div>
                {o.recommended_action && <p className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-xs text-muted-foreground"><span className="text-foreground">Recommended:</span> {o.recommended_action}</p>}
                {o.priority_reason && <p className="mt-2 rounded-lg border border-gold/15 bg-gold/5 px-3 py-2 text-xs text-muted-foreground"><span className="text-gold">Why this ranks here:</span> {o.priority_reason}</p>}
                {expanded === o.id && <div className="mt-3 rounded-lg border border-white/10 p-3 text-xs text-muted-foreground"><span className="font-medium text-foreground">Evidence:</span> {o.evidence || "No evidence recorded."}</div>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" disabled={alreadyLaunched || launching === o.id || !enabled} onClick={() => launch(o)} className="bot-gradient-gold text-black">
                    {alreadyLaunched ? "Mission created" : launching === o.id ? "Launching…" : <>Launch Mission <ArrowRight className="ml-1.5 h-3.5 w-3.5" /></>}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setExpanded(expanded === o.id ? null : o.id)}><Eye className="mr-1.5 h-3.5 w-3.5" /> Evidence</Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={Radar} title="No real opportunities yet" description="Add prospects and operational tasks, then run a scan. BOT will rank what deserves attention using your actual business data." action={<Button onClick={scan} disabled={!profile || scanning || !enabled} className="bot-gradient-gold text-black">Run first scan</Button>} />
      )}
    </div>
  );
}