import React from "react";
import { Link } from "react-router-dom";
import DashboardCard from "@/components/bot/DashboardCard";
import RadialGauge from "@/components/controlcenter/RadialGauge";
import { ShieldCheck, LockKeyhole } from "lucide-react";

const AUTOPILOT_LEVELS = new Set(["guarded_autopilot", "managed_autopilot"]);

function formatLevel(level) {
  return String(level || "observe").replace(/_/g, " ");
}

export default function TrustCenterCard({ loading, error, trust }) {
  const avg = trust.length
    ? Math.round(trust.reduce((sum, profile) => sum + Number(profile.trust_score || 0), 0) / trust.length)
    : null;

  const autopilot = trust.filter((profile) => AUTOPILOT_LEVELS.has(profile.autonomy_level)).length;
  const restricted = trust.length - autopilot;
  const withSpendCeiling = trust.filter((profile) => Number(profile.allowed_spend || 0) > 0).length;
  const withRiskCeiling = trust.filter((profile) => Number(profile.max_risk_score || 0) > 0).length;

  return (
    <DashboardCard
      eyebrow="Trust"
      title="Trust & Autonomy"
      icon={ShieldCheck}
      to="/trust"
      loading={loading}
      error={error}
      empty={!loading && !error && trust.length === 0}
      emptyTitle="No trust profiles"
      emptyDescription="Trust profiles are created during setup and begin in conservative modes."
      summary={
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <RadialGauge value={avg} label="Average trust" />
          <div className="min-w-0 flex-1">
            <p className="font-heading text-2xl font-bold text-gold">{trust.length}</p>
            <p className="text-xs text-muted-foreground">Capability trust profiles</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-md border border-gold/15 bg-gold/5 p-2">
                <p className="font-heading text-base font-bold text-gold">{autopilot}</p>
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Autopilot levels</p>
              </div>
              <div className="rounded-md border border-white/10 bg-black/25 p-2">
                <p className="font-heading text-base font-bold text-foreground">{restricted}</p>
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Observe / recommend</p>
              </div>
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex items-start gap-2 rounded-md border border-gold/15 bg-gold/5 px-3 py-2.5">
          <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Trust score does not override permissions. Stored autonomy level, spend ceilings, risk ceilings,
            prohibited actions and owner approvals still govern what BOT may do.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-white/10 bg-black/25 p-2.5">
            <p className="font-heading text-lg font-bold text-foreground">{withSpendCeiling}</p>
            <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Spend ceilings set</p>
          </div>
          <div className="rounded-md border border-white/10 bg-black/25 p-2.5">
            <p className="font-heading text-lg font-bold text-foreground">{withRiskCeiling}</p>
            <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Risk ceilings set</p>
          </div>
        </div>

        <ul className="space-y-2">
          {trust.slice(0, 5).map((profile) => {
            const score = Math.max(0, Math.min(100, Number(profile.trust_score || 0)));
            const ceiling = Math.max(0, Math.min(100, Number(profile.trust_ceiling ?? 100)));
            const effective = Math.min(score, ceiling);
            const isAutopilot = AUTOPILOT_LEVELS.has(profile.autonomy_level);

            return (
              <li key={profile.id} className="rounded-md border border-gold/10 bg-black/25 p-2.5">
                <div className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isAutopilot ? "bg-gold" : "bg-muted-foreground"}`} />
                  <Link
                    to="/trust"
                    className="min-w-0 flex-1 truncate text-sm font-medium text-foreground hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                  >
                    {profile.display_name || profile.capability || "Capability"}
                  </Link>
                  <span className="shrink-0 font-heading text-xs font-semibold text-gold">
                    {Math.round(score)}
                  </span>
                </div>

                <div className="mt-2">
                  <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gold"
                      style={{ width: `${effective}%` }}
                      aria-hidden="true"
                    />
                    {ceiling < 100 && (
                      <span
                        className="absolute bottom-0 top-0 w-px bg-white/70"
                        style={{ left: `${ceiling}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-wider text-muted-foreground">
                    <span>{formatLevel(profile.autonomy_level)}</span>
                    <span>Ceiling {Math.round(ceiling)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </DashboardCard>
  );
}
