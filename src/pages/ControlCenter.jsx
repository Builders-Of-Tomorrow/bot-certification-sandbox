import React from "react";
import { useControlCenterData } from "@/hooks/useControlCenterData";
import { startOfMonth } from "@/lib/bot-utils";
import ExecutiveCommandCard from "@/components/controlcenter/ExecutiveCommandCard";
import MissionControlCard from "@/components/controlcenter/MissionControlCard";
import ProofLedgerCard from "@/components/controlcenter/ProofLedgerCard";
import OpportunityRadarCard from "@/components/controlcenter/OpportunityRadarCard";
import PipelineCard from "@/components/controlcenter/PipelineCard";
import AutomationCenterCard from "@/components/controlcenter/AutomationCenterCard";
import BusinessTwinCard from "@/components/controlcenter/BusinessTwinCard";
import TrustCenterCard from "@/components/controlcenter/TrustCenterCard";
import UpcomingCallsCard from "@/components/controlcenter/UpcomingCallsCard";
import QuickActionCenter from "@/components/controlcenter/QuickActionCenter";
import ApprovalCenterCard from "@/components/controlcenter/ApprovalCenterCard";
import ExecutiveBriefing from "@/components/controlcenter/ExecutiveBriefing";
import AIBrainPanel from "@/components/controlcenter/AIBrainPanel";
import IntelligenceCoreCard from "@/components/controlcenter/IntelligenceCoreCard";
import SystemHealthCard from "@/components/controlcenter/SystemHealthCard";
import CommandDeckBackdrop from "@/components/controlcenter/CommandDeckBackdrop";
import BOTCoreOrb from "@/components/controlcenter/BOTCoreOrb";
import { Link } from "react-router-dom";
import { Activity, Rocket, RefreshCw, AlertCircle } from "lucide-react";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";

export default function ControlCenter() {
  const { loading, error, data, refetch } = useControlCenterData();
  const { refreshing, pullDistance, refreshError } = usePullToRefresh(refetch, {
    getScrollElement: () => document.getElementById("main-content"),
  });

  const missions = data?.missions || [];
  const approvals = data?.approvals || [];
  const opps = data?.opps || [];
  const proof = data?.proof || [];
  const trust = data?.trust || [];
  const leads = data?.leads || [];
  const profile = data?.profile || null;

  const activeMissions = missions.filter((m) =>
    ["approved", "planning", "running", "monitoring", "awaiting_approval"].includes(m.status)
  );
  const pendingApprovals = approvals.filter((a) => a.status === "pending");
  const completedMissions = missions.filter((m) =>
    ["completed", "partially_successful"].includes(m.status)
  );
  const failedMissions = missions.filter((m) =>
    ["failed", "cancelled", "rolled_back"].includes(m.status)
  );
  const topOpps = opps.filter((o) => ["new", "reviewed"].includes(o.status));
  const trustAvg = trust.length
    ? Math.round(trust.reduce((s, t) => s + Number(t.trust_score || 0), 0) / trust.length)
    : 0;

  const monthStart = startOfMonth();
  const monthProof = proof.filter((p) => new Date(p.created_date) >= monthStart);
  const netValue = monthProof.reduce(
    (s, p) => s + Number(p.revenue_attributed || 0) - Number(p.cost || 0),
    0
  );
  const monthHoursSaved = monthProof.reduce((s, p) => s + Number(p.hours_saved || 0), 0);

  return (
    <div className="cc-shell cc-mobile-safe">
      <CommandDeckBackdrop />
      <div className="cc-interface space-y-4">
      {(pullDistance > 0 || refreshing || refreshError) && (
        <div
          className="fixed left-1/2 top-2 z-50 -translate-x-1/2 md:hidden"
          role="status"
        >
          <div className={`flex items-center gap-1.5 rounded-full border bg-black/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur ${refreshError ? "border-red-500/40 text-red-300" : "border-gold/40 text-gold"}`}>
            {refreshError ? (
              <><AlertCircle className="h-3 w-3" /> Refresh failed</>
            ) : (
              <><RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />{refreshing ? "Refreshing…" : "Pull to refresh"}</>
            )}
          </div>
        </div>
      )}
      <header className="cc-command-header cc-depth-card bot-card relative overflow-hidden px-5 py-6 text-center sm:px-8 sm:py-7">
        <div className="cc-header-glow" aria-hidden="true" />
        <div className="relative">
          <p className="text-[10px] uppercase tracking-[0.34em] text-gold/70">Builders Of Tomorrow</p>
          <h1 className="mt-1 font-heading text-4xl font-bold tracking-[0.16em] text-white sm:text-5xl">
            B<span className="text-gold">Ø</span>T
          </h1>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.28em] text-gold sm:text-sm">
            Control Center
          </p>
          <div className="mx-auto mt-3 h-px w-20 bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
          <p className="mt-3 text-[10px] uppercase tracking-[0.28em] text-muted-foreground sm:text-xs">
            Business Operating System
          </p>
          {profile?.business_name && (
            <p className="mt-2 text-xs text-muted-foreground">
              Operating workspace: <span className="font-medium text-foreground">{profile.business_name}</span>
            </p>
          )}
          <Link
            to="/client-launch"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold/25 bg-black/40 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold transition-colors hover:bg-gold/10"
          >
            <Rocket className="h-3 w-3" /> Launch Overview
          </Link>
        </div>

        <div className="absolute right-4 top-4 hidden items-center gap-2 rounded-full border border-gold/25 bg-black/50 px-3 py-1.5 sm:flex">
          <Activity className={`h-3.5 w-3.5 ${error ? "text-amber-300" : "text-success"}`} />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {error ? "Attention" : loading ? "Syncing" : "Live"}
          </span>
        </div>
      </header>

      <BOTCoreOrb />

      <QuickActionCenter />

      <div className="cc-dashboard-grid grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,1.12fr)_minmax(0,1fr)]">
        <div className="cc-column cc-column-left order-2 space-y-4 xl:order-1">
          <ExecutiveCommandCard
            loading={loading}
            error={error}
            trustAvg={trustAvg}
            trustCount={trust.length}
            pendingApprovals={pendingApprovals}
            topOpps={topOpps}
            recentProof={proof}
            netValue={netValue}
            monthProofCount={monthProof.length}
          />
          <MissionControlCard
            loading={loading}
            error={error}
            activeMissions={activeMissions}
            pendingApprovals={pendingApprovals}
            completedMissions={completedMissions}
            failedMissions={failedMissions}
            approvals={approvals}
          />
          <ProofLedgerCard loading={loading} error={error} proof={proof} />
        </div>

        <div className="cc-column cc-column-center order-1 space-y-4 xl:order-2">
          <IntelligenceCoreCard
            loading={loading}
            error={error}
            trustAvg={trustAvg}
            trustCount={trust.length}
            activeMissions={activeMissions}
            opportunities={topOpps}
            profile={profile}
          />
          <BusinessTwinCard loading={loading} error={error} profile={profile} />
          <TrustCenterCard loading={loading} error={error} trust={trust} />
        </div>

        <div className="cc-column cc-column-right order-3 space-y-4">
          <OpportunityRadarCard
            loading={loading}
            error={error}
            opps={opps}
            onMissionStarted={refetch}
          />
          <ApprovalCenterCard approvals={approvals} onDecided={refetch} loading={loading} dataError={error} />
          <PipelineCard loading={loading} error={error} leads={leads} />
          <AutomationCenterCard
            loading={loading}
            error={error}
            trust={trust}
            monthHoursSaved={monthHoursSaved}
          />
        </div>
      </div>

      <div className="cc-dashboard-footer grid gap-4 lg:grid-cols-2">
        <UpcomingCallsCard />
        <SystemHealthCard
          loading={loading}
          error={error}
          failedMissions={failedMissions}
          pendingApprovals={pendingApprovals}
          trust={trust}
          profile={profile}
        />
      </div>

      {!loading && !error && profile && <AIBrainPanel key={profile.id} profile={profile} onSynced={refetch} />}
      <ExecutiveBriefing loading={loading} error={error} data={data} />
      </div>
    </div>
  );
}