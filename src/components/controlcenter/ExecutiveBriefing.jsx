import React from "react";
import { money } from "@/lib/bot-utils";
import { TrendingUp, AlertTriangle, ListChecks, Sparkles, Clock, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

function BriefingCard({ icon: Icon, label, accent, children }) {
  const accentColor = accent === "gold" ? "text-gold" : accent === "amber" ? "text-amber-300" : accent === "red" ? "text-alert" : "text-success";
  return (
    <div className="bot-card p-4">
      <div className="flex items-center gap-2.5">
        <Icon className={`h-4 w-4 ${accentColor}`} />
        <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h3>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export default function ExecutiveBriefing({ loading, error, data }) {
  const opps = data?.opps || [];
  const missions = data?.missions || [];
  const approvals = data?.approvals || [];
  const tasks = data?.tasks || [];
  const proof = data?.proof || [];

  // SECTION 1 — Biggest opportunity (highest score, new/reviewed)
  const topOpp = opps.find((o) => ["new", "reviewed"].includes(o.status)) || opps[0] || null;

  // SECTION 2 — Biggest risk (real attention areas only)
  const pendingApprovals = approvals.filter((a) => a.status === "pending");
  const failedMissions = missions.filter((m) => ["failed", "cancelled", "rolled_back"].includes(m.status));
  const today = new Date().toISOString().slice(0, 10);
  const overdueTasks = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today);
  const recentProof = proof.slice(0, 5);
  const recentActivity = recentProof.length;
  const decliningActivity = recentActivity === 0 && proof.length === 0;
  const risks = [
    ...(pendingApprovals.length ? [{ type: "Pending approvals", count: pendingApprovals.length, detail: `${pendingApprovals.length} approval${pendingApprovals.length === 1 ? "" : "s"} waiting`, to: "/approvals" }] : []),
    ...(failedMissions.length ? [{ type: "Failed missions", count: failedMissions.length, detail: `${failedMissions.length} mission${failedMissions.length === 1 ? "" : "s"} need recovery`, to: "/missions" }] : []),
    ...(overdueTasks.length ? [{ type: "Overdue tasks", count: overdueTasks.length, detail: `${overdueTasks.length} task${overdueTasks.length === 1 ? "" : "s"} past due`, to: "/tasks" }] : []),
    ...(decliningActivity ? [{ type: "No measured activity", count: 0, detail: "No Proof Ledger entries yet — BOT has no verified outcomes", to: "/proof" }] : []),
  ];
  const topRisk = risks[0] || null;

  // SECTION 3 — Recommended actions (ranked from existing data)
  const actions = [
    ...(topOpp ? [{ action: `Pursue "${topOpp.title}"`, reason: `Opportunity score ${Math.round(topOpp.opportunity_score || 0)} · ${money(topOpp.estimated_revenue_impact)} potential`, source: "Opportunity Radar", to: "/opportunities" }] : []),
    ...(pendingApprovals.length ? [{ action: `Review ${pendingApprovals.length} pending approval${pendingApprovals.length === 1 ? "" : "s"}`, reason: "Owner decision required before BOT can proceed", source: "Approvals", to: "/approvals" }] : []),
    ...(overdueTasks.length ? [{ action: `Resolve ${overdueTasks.length} overdue task${overdueTasks.length === 1 ? "" : "s"}`, reason: "Past due — may block delivery", source: "Tasks", to: "/tasks" }] : []),
    ...(failedMissions.length ? [{ action: `Recover ${failedMissions.length} failed mission${failedMissions.length === 1 ? "" : "s"}`, reason: "Rollback or relaunch needed", source: "Missions", to: "/missions" }] : []),
    ...(!topOpp && opps.length === 0 ? [{ action: "Run Opportunity Radar", reason: "No opportunities ranked yet — scan for new ones", source: "Opportunity Radar", to: "/opportunities" }] : []),
  ].slice(0, 4);

  // SECTION 4 — Recent results (Proof Ledger)
  const completedMissions = missions.filter((m) => ["completed", "partially_successful"].includes(m.status));
  const monthProof = proof.filter((p) => new Date(p.created_date) >= new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const revAttr = monthProof.reduce((s, p) => s + Number(p.revenue_attributed || 0), 0);
  const hoursSaved = monthProof.reduce((s, p) => s + Number(p.hours_saved || 0), 0);

  // SECTION 5 — Pending owner decisions
  const awaitingReview = missions.filter((m) => ["awaiting_approval", "proposed"].includes(m.status));
  const decisions = [
    ...pendingApprovals.slice(0, 3).map((a) => ({ title: a.title || a.action || "Approval request", meta: "Approval", to: "/approvals", id: a.id })),
    ...awaitingReview.slice(0, 3).map((m) => ({ title: m.name, meta: "Mission review", to: "/missions", id: m.id })),
  ];

  if (loading) {
    return (
      <section className="bot-card overflow-hidden">
        <div className="flex items-center gap-3 border-b border-white/10 bg-gradient-to-r from-gold/5 to-transparent p-4 sm:p-5">
          <div className="h-8 w-8 animate-pulse rounded-md bg-white/10" />
          <div className="h-5 w-64 animate-pulse rounded bg-white/10" />
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-md bg-white/5" />
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="bot-card p-5">
        <p className="text-sm text-alert">Could not load executive briefing: {error}</p>
      </section>
    );
  }

  return (
    <section className="bot-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-white/10 bg-gradient-to-r from-gold/8 to-transparent p-4 sm:p-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-md border border-gold/40 bg-gold/5">
          <Sparkles className="h-4 w-4 text-gold" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] text-gold">Recorded Business Overview</p>
          <h2 className="mt-0.5 font-heading text-lg font-bold tracking-tight text-white sm:text-xl">
            {greeting()}. Here is what matters today.
          </h2>
        </div>
      </div>

      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* SECTION 1 — Biggest Opportunity */}
        <BriefingCard icon={TrendingUp} label="Biggest Opportunity" accent="gold">
          {topOpp ? (
            <div>
              <p className="text-sm font-semibold text-foreground">{topOpp.title}</p>
              <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="font-heading font-bold text-gold">Score {Math.round(topOpp.opportunity_score || 0)}</span>
                <span>{money(topOpp.estimated_revenue_impact)} potential</span>
              </div>
              {topOpp.priority_reason && (
                <p className="mt-2 text-xs text-muted-foreground">
                  <span className="text-gold/80">Why: </span>{topOpp.priority_reason}
                </p>
              )}
              {topOpp.recommended_action && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  <span className="text-gold/80">Next: </span>{topOpp.recommended_action}
                </p>
              )}
              <Link to="/opportunities" className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-gold hover:text-gold-soft">
                Review <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No opportunities ranked yet. Run Opportunity Radar to discover them.</p>
          )}
        </BriefingCard>

        {/* SECTION 2 — Biggest Risk */}
        <BriefingCard icon={AlertTriangle} label="Requires Attention" accent={topRisk ? "amber" : "success"}>
          {topRisk ? (
            <div>
              <p className="text-sm font-semibold text-foreground">{topRisk.detail}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {risks.length} area{risks.length === 1 ? "" : "s"} need attention
              </p>
              <ul className="mt-2 space-y-1">
                {risks.slice(0, 3).map((r, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <span className="h-1 w-1 shrink-0 rounded-full bg-amber-300" />
                    <span className="text-muted-foreground">{r.type}</span>
                    <span className="ml-auto font-medium text-foreground">{r.count}</span>
                  </li>
                ))}
              </ul>
              <Link to={topRisk.to} className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-gold hover:text-gold-soft">
                Resolve <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <p className="text-sm text-success">All clear — no attention areas detected.</p>
          )}
        </BriefingCard>

        {/* SECTION 3 — Recommended Actions */}
        <BriefingCard icon={ListChecks} label="Recommended Actions" accent="gold">
          {actions.length ? (
            <ul className="space-y-2">
              {actions.map((a, i) => (
                <li key={i}>
                  <Link to={a.to} className="block">
                    <p className="text-sm font-medium text-foreground hover:text-gold">{a.action}</p>
                    <p className="text-xs text-muted-foreground">{a.reason}</p>
                    <p className="text-[10px] uppercase tracking-wider text-gold/50">{a.source}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No actions pending. BOT is operating normally.</p>
          )}
        </BriefingCard>

        {/* SECTION 4 — Recent Results */}
        <BriefingCard icon={Sparkles} label="Recent Results" accent="success">
          {recentProof.length || completedMissions.length ? (
            <div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span><span className="font-heading font-bold text-success">{money(revAttr)}</span> attributed</span>
                <span><span className="font-heading font-bold text-foreground">{hoursSaved}h</span> saved</span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {recentProof.slice(0, 3).map((p) => (
                  <li key={p.id} className="flex items-start gap-2 text-xs">
                    <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-success/60" />
                    <span className="truncate text-muted-foreground">{p.action}</span>
                  </li>
                ))}
                {completedMissions.length > 0 && (
                  <li className="flex items-center gap-2 text-xs">
                    <span className="h-1 w-1 shrink-0 rounded-full bg-success/60" />
                    <span className="text-muted-foreground">{completedMissions.length} mission{completedMissions.length === 1 ? "" : "s"} completed</span>
                  </li>
                )}
              </ul>
              <Link to="/proof" className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-gold hover:text-gold-soft">
                View ledger <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No verified outcomes yet. Complete a mission and record its result.</p>
          )}
        </BriefingCard>

        {/* SECTION 5 — Pending Owner Decisions */}
        <BriefingCard icon={Clock} label="Pending Owner Decisions" accent={decisions.length ? "amber" : "success"}>
          {decisions.length ? (
            <ul className="space-y-2">
              {decisions.slice(0, 4).map((d) => (
                <li key={d.id}>
                  <Link to={d.to} className="block">
                    <p className="truncate text-sm font-medium text-foreground hover:text-gold">{d.title}</p>
                    <p className="text-[10px] uppercase tracking-wider text-gold/50">{d.meta}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-success">No decisions waiting on you.</p>
          )}
        </BriefingCard>

        {/* Summary tile — fills the 6th slot on lg */}
        <div className="bot-card flex flex-col justify-center p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">BOT Status</p>
          <p className="mt-1 font-heading text-2xl font-bold text-gold">
            {pendingApprovals.length || failedMissions.length || overdueTasks.length ? "Needs you" : "On track"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {missions.filter((m) => ["running", "monitoring"].includes(m.status)).length} missions running · {opps.length} opportunities ranked
          </p>
        </div>
      </div>
    </section>
  );
}