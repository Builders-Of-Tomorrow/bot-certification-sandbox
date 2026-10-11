import React from "react";
import { money } from "@/lib/bot-utils";
import { getVerificationTier, computeValueTiers } from "@/lib/proofVerification";
import { isOnboardingMission } from "@/lib/bot-utils";
import { DollarSign, Target, Clock, CheckCircle, UserCheck, Database } from "lucide-react";

// Value Summary
// Shows BOT's verified business impact using ONLY existing verified data.
// Never inflates totals with unverified value.
export default function StoryValueSummary({ allProofs, allMissions }) {
  const { tiers, counts, totalVerified } = computeValueTiers(allProofs);

  const verifiedProofs = (allProofs || []).filter((p) => {
    const tier = getVerificationTier(p);
    return tier === 'owner_verified' || tier === 'system_verified';
  });

  const completedMissions = (allMissions || []).filter((m) =>
    !isOnboardingMission(m) && ["completed", "partially_successful"].includes(m.status)
  );

  const totalTimeSaved = verifiedProofs.reduce((sum, p) => sum + Number(p.hours_saved || 0), 0);
  const verifiedOpportunities = new Set(
    verifiedProofs.filter((p) => p.opportunity_id).map((p) => p.opportunity_id)
  ).size;

  const metrics = [
    {
      icon: DollarSign,
      label: "Verified Revenue",
      value: money(totalVerified),
      sub: `${counts.owner_verified + counts.system_verified} verified outcome(s)`,
      accent: true,
    },
    {
      icon: Target,
      label: "Verified Opportunities",
      value: verifiedOpportunities,
      sub: "with verified outcomes",
    },
    {
      icon: Clock,
      label: "Time Saved",
      value: totalTimeSaved > 0 ? `${totalTimeSaved}h` : "—",
      sub: "from verified outcomes",
    },
    {
      icon: CheckCircle,
      label: "Missions Completed",
      value: completedMissions.length,
      sub: "real missions finished",
    },
    {
      icon: UserCheck,
      label: "Owner-Confirmed",
      value: counts.owner_verified,
      sub: "you verified these",
    },
    {
      icon: Database,
      label: "System-Confirmed",
      value: counts.system_verified,
      sub: "connected system verified",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-gold/30 bg-gold/5 p-4">
        <p className="text-sm font-bold text-gold">BOT's Impact</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Only verified results are counted. Estimated or unverified value is never included in these totals.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className={`rounded-lg border p-4 ${
                m.accent ? "border-gold/30 bg-gold/5 bot-ring-gold" : "border-white/10 bg-white/5"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{m.label}</p>
                  <p className={`mt-2 font-heading text-xl font-bold tracking-tightest ${m.accent ? "bot-gold-text" : "text-foreground"}`}>
                    {m.value}
                  </p>
                  {m.sub && <p className="mt-0.5 text-[10px] text-muted-foreground">{m.sub}</p>}
                </div>
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${m.accent ? "bot-gradient-gold text-black" : "bg-white/5 text-muted-foreground"}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Unverified warning */}
      {counts.unverified > 0 && (
        <p className="text-xs text-muted-foreground">
          {counts.unverified} unverified outcome(s) and {counts.rejected} rejected outcome(s) are not included in these totals.
        </p>
      )}
    </div>
  );
}