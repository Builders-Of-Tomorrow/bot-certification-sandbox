import React from "react";
import { autonomyOwner } from "@/lib/missionStory";
import { Lock, CheckCircle2, ArrowUpCircle, BarChart3 } from "lucide-react";

// Step 9: Autonomy Progress
// Shows what BOT can do next, with progress toward the next level.
// Respects MAX_AUTONOMY — never shows an impossible upgrade CTA.
export default function StoryAutonomyProgress({ trustProfile }) {
  if (!trustProfile) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <p className="text-sm text-muted-foreground">
          Autonomy progress will appear here once BOT's permission profile is set up.
        </p>
      </div>
    );
  }

  const level = trustProfile.autonomy_level || 'observe';
  const owner = autonomyOwner(level);
  const rec = trustProfile.autonomy_recommendation || {};
  const atMaximum = rec.at_maximum === true;
  const eligible = rec.eligible === true;
  const nextLevel = rec.eligible_next_level;
  const nextOwner = nextLevel ? autonomyOwner(nextLevel) : null;

  // At maximum — no upgrade possible
  if (atMaximum) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-gold/30 bg-gold/5 p-4">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-gold" />
            <p className="text-sm font-bold text-gold">Maximum permitted authority reached</p>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            BOT has reached the highest autonomy level allowed for this type of work ({rec.max_autonomy_label || owner.label}).
            No further upgrade is permitted.
          </p>
        </div>

        {/* Current permission recap */}
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Current Permission</p>
          <p className="mt-1 text-sm font-medium text-foreground">{owner.label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{owner.explanation}</p>
        </div>
      </div>
    );
  }

  // Not eligible yet
  if (!eligible) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            <p className="text-sm font-bold text-foreground">BOT has not earned additional authority yet</p>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            BOT needs more verified results and demonstrated judgment before it can earn more autonomy.
            The progress bars below show what BOT needs.
          </p>
        </div>

        {/* Progress metrics */}
        <ProgressMetrics trustProfile={trustProfile} rec={rec} nextLevel={nextLevel} />

        {/* Block reasons */}
        {rec.blocking_conditions?.length > 0 && (
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">What BOT Needs</p>
            <ul className="mt-2 space-y-1">
              {rec.blocking_conditions.slice(0, 5).map((c, i) => (
                <li key={i} className="text-xs text-muted-foreground">• {c}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // Eligible for upgrade — owner approval required
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
        <div className="flex items-center gap-2">
          <ArrowUpCircle className="h-5 w-5 text-emerald-400" />
          <p className="text-sm font-bold text-emerald-300">BOT is eligible for additional authority</p>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          BOT has demonstrated enough verified results and good judgment to earn more autonomy.
          Your approval is required before any upgrade.
        </p>
      </div>

      {/* Current → Next */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Current Permission</p>
          <p className="mt-1 text-sm font-medium text-foreground">{owner.label}</p>
        </div>
        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Next Possible Level</p>
          <p className="mt-1 text-sm font-medium text-emerald-300">{nextOwner?.label || "—"}</p>
        </div>
      </div>

      {/* Progress metrics */}
      <ProgressMetrics trustProfile={trustProfile} rec={rec} nextLevel={nextLevel} />

      {/* Eligibility reasons */}
      {rec.reasons?.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground min-h-[44px] flex items-center">
            Why BOT is eligible
          </summary>
          <ul className="mt-2 space-y-1">
            {rec.reasons.slice(0, 8).map((r, i) => (
              <li key={i} className="flex items-start gap-1.5 text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                {r}
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="text-xs text-muted-foreground">
        Visit the Trust page to review and approve this upgrade.
      </p>
    </div>
  );
}

function ProgressMetrics({ trustProfile, rec, nextLevel }) {
  const evidence = rec.evidence_summary || {};
  const shadow = evidence.shadow || {};

  const metrics = [
    {
      label: "Trust Score",
      current: evidence.trust_score ?? trustProfile.trust_score ?? 0,
      target: "—",
      display: `${evidence.trust_score ?? trustProfile.trust_score ?? 0}`,
    },
    {
      label: "Verified Missions",
      current: evidence.verified_missions ?? 0,
      target: rec.blocking_conditions?.some(b => b.includes("Mission")) ? "—" : "✓",
      display: `${evidence.verified_missions ?? 0}`,
    },
    {
      label: "Shadow Decisions",
      current: shadow.total_evaluated ?? 0,
      target: "—",
      display: `${shadow.total_evaluated ?? 0}`,
    },
    {
      label: "Shadow Approval",
      current: shadow.approval_rate ?? 0,
      target: "—",
      display: `${shadow.approval_rate ?? 0}%`,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {metrics.map((m) => (
        <div key={m.label} className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{m.label}</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{m.display}</p>
        </div>
      ))}
    </div>
  );
}