import React from "react";
import { Link } from "react-router-dom";
import DashboardCard from "@/components/bot/DashboardCard";
import { AlertTriangle, Clock3, Rocket, ShieldCheck } from "lucide-react";

function Metric({ value, label, tone = "default" }) {
  const toneClasses =
    tone === "amber"
      ? "border-amber-300/20 bg-amber-300/5 text-amber-300"
      : tone === "green"
      ? "border-success/20 bg-success/5 text-success"
      : tone === "red"
      ? "border-alert/25 bg-alert/5 text-alert"
      : "border-gold/15 bg-gold/5 text-foreground";

  return (
    <div className={`rounded-md border p-2.5 text-center ${toneClasses}`}>
      <p className="font-heading text-xl font-bold">{value}</p>
      <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    </div>
  );
}

function missionProgress(mission) {
  const raw = mission?.progress_percent ?? mission?.progress ?? null;
  const numeric = Number(raw);
  return Number.isFinite(numeric) ? Math.max(0, Math.min(100, numeric)) : null;
}

function recentState(mission) {
  if (mission?.execution_started_at) {
    const date = new Date(mission.execution_started_at);
    if (!Number.isNaN(date.getTime())) return `Started ${date.toLocaleDateString()}`;
  }
  if (mission?.deadline) return `Due ${mission.deadline}`;
  return null;
}

export default function MissionControlCard({
  loading,
  error,
  activeMissions,
  pendingApprovals,
  completedMissions,
  failedMissions,
  approvals = [],
}) {
  const hasAny =
    activeMissions.length ||
    pendingApprovals.length ||
    completedMissions.length ||
    failedMissions.length;

  const pendingByMission = new Map(
    approvals
      .filter((approval) => approval.status === "pending" && approval.mission_id)
      .map((approval) => [approval.mission_id, approval])
  );

  return (
    <DashboardCard
      eyebrow="Execution"
      title="Mission Control"
      icon={Rocket}
      to="/missions"
      loading={loading}
      error={error}
      empty={!loading && !error && !hasAny}
      emptyTitle="No mission activity yet"
      emptyDescription="Run Opportunity Radar and launch a recommendation."
      summary={
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Metric value={activeMissions.length} label="Active" />
          <Metric value={pendingApprovals.length} label="Pending" tone="amber" />
          <Metric value={completedMissions.length} label="Completed" tone="green" />
          <Metric value={failedMissions.length} label="Failed" tone="red" />
        </div>
      }
    >
      <div className="space-y-4">
        {activeMissions.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Active missions</p>
              <Link to="/missions" className="text-[10px] font-medium text-gold hover:underline">
                Open mission board
              </Link>
            </div>

            <ul className="mt-2 space-y-2.5">
              {activeMissions.slice(0, 4).map((mission) => {
                const progress = missionProgress(mission);
                const approval = pendingByMission.get(mission.id);
                const state = recentState(mission);
                const agents = Array.isArray(mission.assigned_agents) ? mission.assigned_agents : [];

                return (
                  <li key={mission.id} className="rounded-md border border-gold/12 bg-black/25 p-3">
                    <div className="flex items-start gap-2">
                      <Link
                        to="/missions"
                        className="min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                      >
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                          <span className="truncate text-sm font-semibold text-foreground hover:text-gold">
                            {mission.name || "Mission"}
                          </span>
                          <span className="ml-auto shrink-0 rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">
                            {mission.status || "active"}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                          {mission.approval_required && (
                            <span className="rounded border border-amber-300/20 bg-amber-300/5 px-1.5 py-0.5 text-amber-300">
                              approval controlled
                            </span>
                          )}
                          {agents.length > 0 && (
                            <span className="rounded border border-gold/15 bg-gold/5 px-1.5 py-0.5 text-muted-foreground">
                              {agents.slice(0, 2).join(", ")}{agents.length > 2 ? ` +${agents.length - 2}` : ""}
                            </span>
                          )}
                          {state && (
                            <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-muted-foreground">
                              {state}
                            </span>
                          )}
                        </div>
                      </Link>
                    </div>

                    {progress != null ? (
                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                          <span>Progress</span>
                          <span>{Math.round(progress)}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-gold/70 to-[#FFD700]"
                            style={{ width: `${progress}%` }}
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-[10px] text-muted-foreground">No progress value recorded yet.</p>
                    )}

                    {approval && (
                      <Link
                        to="/approvals"
                        className="mt-3 flex min-h-[44px] items-center gap-2 rounded-md border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-xs text-amber-200 hover:bg-amber-300/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/50"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{approval.title || "Owner approval required"}</span>
                        <span className="text-[9px] uppercase tracking-wider">Review</span>
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {pendingApprovals.length > 0 && (
          <div className="border-t border-gold/10 pt-3">
            <div className="flex items-center gap-2">
              <Clock3 className="h-3.5 w-3.5 text-amber-300" />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Pending owner decisions</p>
            </div>
            <ul className="mt-2 space-y-1.5">
              {pendingApprovals.slice(0, 3).map((approval) => (
                <li key={approval.id}>
                  <Link
                    to="/approvals"
                    className="flex min-h-[44px] items-center gap-2 rounded-md border border-transparent bg-amber-300/5 px-2.5 py-2 text-sm hover:border-amber-300/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/50"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />
                    <span className="min-w-0 flex-1 truncate text-foreground">
                      {approval.title || approval.proposed_action || "Approval needed"}
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-amber-300">Review</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {failedMissions.length > 0 && (
          <div className="border-t border-alert/15 pt-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-alert" />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Failed / recovery needed</p>
            </div>
            <ul className="mt-2 space-y-1.5">
              {failedMissions.slice(0, 3).map((mission) => (
                <li key={mission.id}>
                  <Link
                    to="/missions"
                    className="flex min-h-[44px] items-center gap-2 rounded-md border border-transparent bg-alert/5 px-2.5 py-2 text-sm hover:border-alert/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-alert/50"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-alert" />
                    <span className="min-w-0 flex-1 truncate text-foreground">{mission.name || "Mission"}</span>
                    <span className="shrink-0 text-[9px] uppercase tracking-wider text-alert">
                      {mission.status || "failed"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </DashboardCard>
  );
}
