import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

// Step 8: Trust
// Shows WHY trust changed, with before/after and a clear reason.
// Does not display unexplained trust score movement.
export default function StoryTrust({ trustProfile, missionId }) {
  if (!trustProfile) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <p className="text-sm text-muted-foreground">
          Trust impact will be shown here once BOT's permission profile is set up for this type of work.
        </p>
      </div>
    );
  }

  const changeLog = trustProfile.trust_change_log || [];
  const missionChanges = changeLog.filter((c) => c.mission_id === missionId);

  if (missionChanges.length === 0) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <div className="flex items-start gap-2">
          <Minus className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">Trust has not changed from this mission</p>
            <p className="mt-1 text-sm text-muted-foreground">
              This mission has not affected BOT's trust score yet. Trust changes when a verified outcome is recorded.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {missionChanges.map((change, idx) => {
        const delta = change.delta || (change.trust_after != null && change.trust_before != null ? change.trust_after - change.trust_before : 0);
        const isPositive = delta > 0;
        const isNegative = delta < 0;
        const isNeutral = delta === 0;

        const Icon = isPositive ? TrendingUp : isNegative ? TrendingDown : Minus;
        const color = isPositive ? "text-emerald-400" : isNegative ? "text-red-400" : "text-muted-foreground";

        return (
          <div key={idx} className={`rounded-lg border p-4 ${
            isPositive ? "border-emerald-500/25 bg-emerald-500/5" :
            isNegative ? "border-red-500/25 bg-red-500/5" :
            "border-white/10 bg-white/5"
          }`}>
            {/* Headline: earned or lost trust */}
            <div className="flex items-center gap-2">
              <Icon className={`h-5 w-5 ${color}`} />
              <p className={`text-sm font-bold ${color}`}>
                {isPositive ? "BOT earned more trust" : isNegative ? "BOT lost trust" : "Trust unchanged"}
              </p>
            </div>

            {/* Before → After */}
            <div className="mt-3 flex items-center gap-3">
              <div className="text-center">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Before</p>
                <p className="text-lg font-bold text-muted-foreground">{change.trust_before ?? "—"}</p>
              </div>
              <div className={`text-2xl ${color}`}>
                {isPositive ? "→" : isNegative ? "→" : "="}
              </div>
              <div className="text-center">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">After</p>
                <p className={`text-lg font-bold ${color}`}>{change.trust_after ?? "—"}</p>
              </div>
              <div className="ml-auto text-right">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Change</p>
                <p className={`text-lg font-bold ${color}`}>
                  {isPositive ? "+" : ""}{delta}
                </p>
              </div>
            </div>

            {/* Reason */}
            {change.reason && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Reason</p>
                <p className="mt-1 text-sm text-foreground">{change.reason}</p>
              </div>
            )}

            {/* Verification tier that triggered it */}
            {change.verification_tier && (
              <p className="mt-2 text-xs text-muted-foreground">
                Verification: <span className="text-foreground">{change.verification_tier.replace(/_/g, " ")}</span>
              </p>
            )}

            {/* Rollback indicator */}
            {change.rollback && (
              <p className="mt-2 text-xs text-red-300">This change was caused by a rollback.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}