import React, { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import { money, pct, startOfMonth, isOnboardingMission, isProductionProof, isProductionOpportunity } from "@/lib/bot-utils";

const ACTIVE_LEAD_STAGES = ["new_lead", "qualified", "ready_to_call", "contacted", "follow_up", "discovery", "proposal", "negotiation"];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [opps, setOpps] = useState([]);
  const [missions, setMissions] = useState([]);
  const [proof, setProof] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [leads, setLeads] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [trust, setTrust] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const p = await getActiveBusinessProfile();
        setProfile(p);
        if (!p) return;
        const scope = { business_profile_id: p.id, is_sample: false };
        const [o, m, pr, a, l, t, tr] = await Promise.all([
          base44.entities.Opportunity.filter(scope, "-opportunity_score", 50),
          base44.entities.Mission.filter(scope, "-created_date", 50),
          base44.entities.ProofEntry.filter({ business_profile_id: p.id }, "-created_date", 100),
          base44.entities.Approval.filter(scope, "-created_date", 50),
          base44.entities.Lead.filter(scope, "-updated_date", 200),
          base44.entities.Task.filter(scope, "-updated_date", 200),
          base44.entities.TrustProfile.filter(scope, "-trust_score", 50)
        ]);
        setOpps((o || []).filter(isProductionOpportunity));
        setMissions(m || []);
        setProof((pr || []).filter(isProductionProof));
        setApprovals(a || []);
        setLeads(l || []);
        setTasks(t || []);
        setTrust(tr || []);
      } catch (e) {
        setError(e?.message || "Could not load Mission Control.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const activeLeads = useMemo(() => leads.filter((lead) => ACTIVE_LEAD_STAGES.includes(lead.status)), [leads]);
  const followupsDue = useMemo(() => activeLeads.filter((lead) => lead.next_follow_up && lead.next_follow_up <= today), [activeLeads, today]);
  const demosBooked = useMemo(() => activeLeads.filter((lead) => lead.demo_status === "booked"), [activeLeads]);
  const onboardingBlocked = useMemo(() => leads.filter((lead) => ["in_progress", "waiting_on_customer"].includes(lead.onboarding_status)), [leads]);
  const overdueTasks = useMemo(() => tasks.filter((task) => task.status !== "done" && task.due_date && task.due_date < today), [tasks, today]);

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;
  if (!profile) return <Navigate to="/business-twin" replace />;

  const topOpp = opps.find((opp) => ["new", "reviewed"].includes(opp.status)) || opps[0] || null;
  const pending = approvals.filter((approval) => approval.status === "pending");
  const activeMissions = missions.filter((mission) => !isOnboardingMission(mission) && ["approved", "planning", "running", "monitoring", "awaiting_approval"].includes(mission.status));
  const completed = missions.filter((mission) => !isOnboardingMission(mission) && ["completed", "partially_successful"].includes(mission.status));
  const trustAverage = trust.length ? Math.round(trust.reduce((sum, item) => sum + Number(item.trust_score || 0), 0) / trust.length) : 0;

  const monthStart = startOfMonth();
  const monthProof = proof.filter((entry) => new Date(entry.created_date) >= monthStart);
  const sumProof = (field) => monthProof.reduce((sum, entry) => sum + Number(entry[field] || 0), 0);
  const revAttr = sumProof("revenue_attributed");
  const leadsCreated = sumProof("leads_created");
  const customersCreated = sumProof("customers_created");
  const hoursSaved = sumProof("hours_saved");
  const botCost = sumProof("cost");

  const totalPotential = opps.reduce((sum, opp) => sum + Number(opp.estimated_revenue_impact || 0), 0);
  const nextAction = topOpp?.recommended_action
    || (followupsDue.length ? `Complete ${followupsDue.length} due prospect follow-up${followupsDue.length === 1 ? "" : "s"}.` : "")
    || (pending.length ? `Review ${pending.length} pending approval${pending.length === 1 ? "" : "s"}.` : "")
    || (overdueTasks.length ? `Resolve ${overdueTasks.length} overdue task${overdueTasks.length === 1 ? "" : "s"}.` : "")
    || "Add current business data and run Opportunity Radar.";

  return (
    <div className="tg">
      <div className="strip">
        <div className="strip-cell">
          <span className="micro">Trust average</span>
          <span className="metric"><i className="dot" />{pct(trustAverage)}</span>
        </div>
        <div className="strip-cell">
          <span className="micro">BOT cost</span>
          <span className="metric"><i className="dot amber" />{money(botCost)}</span>
        </div>
        <div className="strip-cell">
          <span className="micro">Net value</span>
          <span className="metric"><i className="dot" />{money(revAttr - botCost)}</span>
        </div>
      </div>

      <div className="hero">
        <p className="eyebrow">{greeting()}.</p>
        <h1>What should {profile?.business_name || "your business"} focus on now?</h1>
        <p>Mission Control ranks current sales, delivery, approvals, opportunities and measured outcomes.</p>
        <Link to="/report" className="action">Weekly report</Link>
      </div>

      {error && <div className="tg-error">{error}</div>}

      <section className="section">
        <header className="section-head">
          <div>
            <h2>Do this next</h2>
            <p className="desc">BOT's highest-value current recommendation based on the data it can see.</p>
          </div>
          {topOpp && <span className="badge"><i className="dot amber" />Score {Math.round(topOpp.opportunity_score || 0)}</span>}
        </header>
        <div className="section-body recommend">
          <div>
            <h3>{topOpp?.title || "Build the operating picture"}</h3>
            <p>{nextAction}</p>
            {topOpp?.priority_reason && <p className="why">Why: {topOpp.priority_reason}</p>}
          </div>
          <Link to="/opportunities" className="action">{topOpp ? "Review opportunity" : "Run first scan"}</Link>
        </div>
      </section>

      <div className="stats">
        <div className="tile">
          <span className="micro">Active prospects</span>
          <span className="metric"><i className="dot" />{activeLeads.length}</span>
          <span className="sub">{followupsDue.length} follow-ups due</span>
        </div>
        <div className="tile accent">
          <span className="micro">Needs your decision</span>
          <span className="metric"><i className="dot amber" />{pending.length}</span>
          <span className="sub">pending approvals</span>
        </div>
        <div className="tile">
          <span className="micro">Active missions</span>
          <span className="metric"><i className="dot" />{activeMissions.length}</span>
          <span className="sub">{completed.length} completed</span>
        </div>
        <div className="tile">
          <span className="micro">Trust average</span>
          <span className="metric"><i className="dot" />{pct(trustAverage)}</span>
          <span className="sub">{trust.length} capabilities</span>
        </div>
      </div>

      <div className="columns">
        <section className="section">
          <header className="section-head">
            <div>
              <h2>Sales pipeline</h2>
              <p className="desc">Immediate sales activity BOT should protect.</p>
            </div>
            <Link to="/pipeline" className="link">Open pipeline</Link>
          </header>
          <div className="section-body">
            <div className="pipeline">
              <div className="tile"><span className="micro">Prospects</span><span className="metric"><i className="dot" />{activeLeads.length}</span></div>
              <div className="tile accent"><span className="micro">Follow-ups due</span><span className="metric"><i className="dot amber" />{followupsDue.length}</span></div>
              <div className="tile"><span className="micro">Demos</span><span className="metric"><i className="dot" />{demosBooked.length}</span></div>
              <div className="tile accent"><span className="micro">Onboarding</span><span className="metric"><i className="dot amber" />{onboardingBlocked.length}</span></div>
            </div>
          </div>
        </section>
        <section className="section">
          <header className="section-head">
            <div>
              <h2>Operating attention</h2>
              <p className="desc">Work that could block sales or delivery.</p>
            </div>
            <Link to="/tasks" className="link">Open tasks</Link>
          </header>
          <div className="section-body">
            <div className="attention">
              <div className="row"><span>Overdue tasks</span><span className={`status${overdueTasks.length ? " red" : ""}`}>{overdueTasks.length}</span></div>
              <div className="row"><span>Pending approvals</span><span className={`status${pending.length ? " amber" : ""}`}>{pending.length}</span></div>
              <div className="row"><span>Ranked opportunities</span><span className="status amber">{opps.length}</span></div>
            </div>
          </div>
        </section>
      </div>

      <div className="columns">
        <section className="section">
          <header className="section-head">
            <div>
              <h2>Active missions</h2>
              <p className="desc">What BOT is currently planning, executing or monitoring.</p>
            </div>
            <Link to="/missions" className="link">View all</Link>
          </header>
          <div className="section-body">
            {activeMissions.length ? activeMissions.slice(0, 3).map((mission) => (
              <div key={mission.id} className="entry">
                <p className="entry-title"><i className="dot" /> {mission.name}</p>
                <p className="entry-meta">{money(mission.expected_value)} estimated value · {mission.progress || mission.progress_percent || 0}% complete</p>
              </div>
            )) : (
              <div className="entry">
                <p className="entry-title"><i className="dot" /> No active missions</p>
                <p className="entry-meta">Run Opportunity Radar and launch a recommendation.</p>
              </div>
            )}
          </div>
        </section>
        <section className="section">
          <header className="section-head">
            <div>
              <h2>Recent measured results</h2>
              <p className="desc">Real Proof Ledger entries only. Estimates and simulations are excluded.</p>
            </div>
            <Link to="/proof" className="link">Open Proof Ledger</Link>
          </header>
          <div className="section-body">
            {proof.length ? proof.slice(0, 3).map((entry) => (
              <div key={entry.id} className="entry">
                <p className="entry-title"><i className="dot" /> {entry.action}</p>
                <p className="entry-meta">{money(entry.revenue_attributed)} attributed · {money(entry.cost)} cost{Number(entry.hours_saved || 0) ? ` · ${entry.hours_saved}h saved` : ""}</p>
              </div>
            )) : (
              <div className="entry">
                <p className="entry-title"><i className="dot" /> No real proof yet</p>
                <p className="entry-meta">Complete a real mission and record its measured outcome.</p>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="section">
        <header className="section-head">
          <div>
            <h2>BOT this month</h2>
            <p className="desc">Measured business value from real, non-rolled-back Proof Ledger entries since the 1st.</p>
          </div>
        </header>
        <div className="section-body">
          <div className="month">
            <div className="tile accent"><span className="micro">Revenue attributed</span><span className="metric"><i className="dot amber" />{money(revAttr)}</span></div>
            <div className="tile"><span className="micro">Leads generated</span><span className="metric"><i className="dot" />{leadsCreated}</span></div>
            <div className="tile"><span className="micro">Customers won</span><span className="metric"><i className="dot" />{customersCreated}</span></div>
            <div className="tile"><span className="micro">Hours saved</span><span className="metric"><i className="dot" />{hoursSaved}</span></div>
            <div className="tile"><span className="micro">BOT cost</span><span className="metric"><i className="dot amber" />{money(botCost)}</span></div>
            <div className="tile accent"><span className="micro">Net value</span><span className="metric"><i className="dot amber" />{money(revAttr - botCost)}</span></div>
          </div>
          {opps.length > 0 && <p className="note">Opportunity Radar currently shows {money(totalPotential)} in estimated potential value. This is an estimate, not Proof Ledger revenue.</p>}
        </div>
      </section>
    </div>
  );
}