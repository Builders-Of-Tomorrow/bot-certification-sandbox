import React from "react";
import DashboardCard from "@/components/bot/DashboardCard";
import RadialGauge from "@/components/controlcenter/RadialGauge";
import { Activity } from "lucide-react";

export default function AutomationCenterCard({ loading, error, trust, monthHoursSaved }) {
  const autopilot = trust.filter((t) =>
    ["guarded_autopilot", "managed_autopilot"].includes(t.autonomy_level)
  ).length;
  const autopilotCoverage = trust.length ? (autopilot / trust.length) * 100 : null;
  const guidedOrRestricted = Math.max(0, trust.length - autopilot);

  return (
    <DashboardCard
      eyebrow="Monitoring"
      title="Automation Center"
      icon={Activity}
      to="/trust"
      loading={loading}
      error={error}
      empty={!loading && !error && trust.length === 0}
      emptyTitle="No trust profiles yet"
      emptyDescription="Trust profiles govern which capabilities may operate with autonomy."
      summary={
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <RadialGauge value={autopilotCoverage} label="Autopilot coverage" />
          <div className="min-w-0 flex-1">
            <p className="font-heading text-2xl font-bold text-gold">{autopilot}/{trust.length}</p>
            <p className="text-xs text-muted-foreground">Capabilities currently at guarded or managed autopilot.</p>
            <p className="mt-3 font-heading text-lg font-semibold text-white">{Number(monthHoursSaved || 0).toLocaleString()}h</p>
            <p className="text-xs text-muted-foreground">Verified hours saved this month from Proof Ledger entries.</p>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-md border border-gold/15 bg-gold/5 p-2.5">
          <p className="font-heading text-lg font-bold text-gold">{autopilot}</p>
          <p className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Autopilot-enabled</p>
        </div>
        <div className="rounded-md border border-white/10 bg-black/25 p-2.5">
          <p className="font-heading text-lg font-bold text-foreground">{guidedOrRestricted}</p>
          <p className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Guided / restricted</p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Autopilot status reflects stored TrustProfile autonomy levels only. Cost, risk and approval ceilings still apply.
      </p>
    </DashboardCard>
  );
}
