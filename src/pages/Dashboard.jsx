import React, { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import { money, isProductionOpportunity } from "@/lib/bot-utils";

const ACTIVE_STAGES = [
  "new_lead", "qualified", "ready_to_call", "contacted",
  "follow_up", "discovery", "proposal", "negotiation"
];
const STAGE_LABELS = {
  new_lead: "New", qualified: "Qualified", ready_to_call: "Ready to call",
  contacted: "Contacted", follow_up: "Follow-up", discovery: "Discovery",
  proposal: "Proposal", negotiation: "Negotiation", won: "Won"
};

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [opps, setOpps] = useState([]);
  const [leads, setLeads] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const p = await getActiveBusinessProfile();
        setProfile(p);
        if (!p) return;
        const scope = { business_profile_id: p.id, is_sample: false };
        const [o, l] = await Promise.all([
          base44.entities.Opportunity.filter(scope, "-opportunity_score", 100),
          base44.entities.Lead.filter(scope, "-updated_date", 300)
        ]);
        setOpps((o || []).filter(isProductionOpportunity));
        setLeads(l || []);
      } catch (e) {
        setError(e?.message || "Could not load dashboard.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const activeLeads = useMemo(() => leads.filter((l) => ACTIVE_STAGES.includes(l.status)), [leads]);
  const wonLeads = useMemo(() => leads.filter((l) => l.status === "won"), [leads]);
  const followupsDue = useMemo(() => activeLeads.filter((l) => l.next_follow_up && l.next_follow_up <= today), [activeLeads, today]);
  const demosBooked = useMemo(() => activeLeads.filter((l) => l.demo_status === "booked"), [activeLeads]);
  const pipelineValue = useMemo(() => activeLeads.reduce((s, l) => s + Number(l.estimated_value || 0), 0), [activeLeads]);
  const wonValue = useMemo(() => wonLeads.reduce((s, l) => s + Number(l.estimated_value || 0), 0), [wonLeads]);
  const openOpps = useMemo(() => opps.filter((o) => ["new", "reviewed"].includes(o.status)), [opps]);
  const oppPotential = useMemo(() => opps.reduce((s, o) => s + Number(o.estimated_revenue_impact || 0), 0), [opps]);
  const byStage = useMemo(() => {
    const m = {};
    for (const s of ACTIVE_STAGES) m[s] = 0;
    for (const l of activeLeads) m[l.status] = (m[l.status] || 0) + 1;
    return m;
  }, [activeLeads]);

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;
  if (!profile) return <Navigate to="/business-twin" replace />;

  const topOpps = openOpps.slice(0, 5);

  return (
    <div className="tg">
      <div className="strip">
        <div className="strip-cell"><span className="micro">Open opportunities</span><span className="metric"><i className="dot" />{openOpps.length}</span></div>
        <div className="strip-cell"><span className="micro">Pipeline value</span><span className="metric"><i className="dot amber" />{money(pipelineValue)}</span></div>
        <div className="strip-cell"><span className="micro">Follow-ups due</span><span className="metric"><i className="dot" />{followupsDue.length}</span></div>
      </div>

      <div className="hero">
        <p className="eyebrow">High-level dashboard</p>
        <h1>Opportunities & sales pipeline at a glance</h1>
        <p>Ranked opportunities against live pipeline progress — what to chase, what's closing, what's stalled.</p>
        <div className="flex flex-wrap gap-2">
          <Link to="/opportunities" className="action">Open radar</Link>
          <Link to="/pipeline" className="action">Open pipeline</Link>
        </div>
      </div>

      {error && <div className="tg-error">{error}</div>}

      <section className="section">
        <header className="section-head">
          <div>
            <h2>Top active opportunities</h2>
            <p className="desc">Highest-scored open opportunities ready for action.</p>
          </div>
          <Link to="/opportunities" className="link">View all</Link>
        </header>
        <div className="section-body">
          {topOpps.length ? topOpps.map((o) => (
            <div key={o.id} className="entry">
              <p className="entry-title"><i className="dot" /> {o.title}</p>
              <p className="entry-meta">{money(o.estimated_revenue_impact)} potential · {o.category}{o.urgency ? ` · ${o.urgency}` : ""} · score {Math.round(o.opportunity_score || 0)}</p>
            </div>
          )) : (
            <div className="entry">
              <p className="entry-title"><i className="dot" /> No open opportunities</p>
              <p className="entry-meta">Run Opportunity Radar to surface new recommendations.</p>
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <header className="section-head">
          <div>
            <h2>Pipeline progress</h2>
            <p className="desc">Active prospects moving through the sales stages.</p>
          </div>
          <Link to="/pipeline" className="link">Open pipeline</Link>
        </header>
        <div className="section-body">
          <div className="pipeline">
            {ACTIVE_STAGES.map((s) => (
              <div key={s} className={`tile${s === "proposal" || s === "negotiation" ? " accent" : ""}`}>
                <span className="micro">{STAGE_LABELS[s]}</span>
                <span className="metric"><i className="dot" />{byStage[s] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="columns">
        <section className="section">
          <header className="section-head">
            <div><h2>Sales attention</h2><p className="desc">Immediate actions BOT should protect.</p></div>
          </header>
          <div className="section-body">
            <div className="attention">
              <div className="row"><span>Follow-ups due</span><span className={`status${followupsDue.length ? " amber" : ""}`}>{followupsDue.length}</span></div>
              <div className="row"><span>Demos booked</span><span className="status">{demosBooked.length}</span></div>
              <div className="row"><span>Active prospects</span><span className="status amber">{activeLeads.length}</span></div>
            </div>
          </div>
        </section>
        <section className="section">
          <header className="section-head">
            <div><h2>Value summary</h2><p className="desc">Estimated value across pipeline and radar.</p></div>
          </header>
          <div className="section-body">
            <div className="attention">
              <div className="row"><span>Pipeline value</span><span className="status amber">{money(pipelineValue)}</span></div>
              <div className="row"><span>Won value</span><span className="status">{money(wonValue)}</span></div>
              <div className="row"><span>Opp. potential</span><span className="status amber">{money(oppPotential)}</span></div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}