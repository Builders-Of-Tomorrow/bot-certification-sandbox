import React from "react";
import StatusBadge from "@/components/bot/StatusBadge";
import { money } from "@/lib/bot-utils";
import { getVerificationTier, computeValueTiers } from "@/lib/proofVerification";
import { tierOwner } from "@/lib/missionStory";
import { ShieldCheck, UserCheck, HelpCircle, XCircle, Database } from "lucide-react";

// Step 7: Proof
// Visually prominent proof section with verification status in owner language.
// NEVER displays unverified revenue as proven revenue.
export default function StoryProof({ proofEntries }) {
  if (!proofEntries || proofEntries.length === 0) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <div className="flex items-start gap-2">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">No proof recorded yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              BOT has not recorded proof for this mission. Once the outcome is recorded and verified,
              the proven value will appear here.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { tiers, counts, totalVerified } = computeValueTiers(proofEntries);

  return (
    <div className="space-y-4">
      {/* Verified total — only owner_verified + system_verified counts */}
      <div className="rounded-lg border border-gold/30 bg-gold/5 p-4">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Proven Value</p>
        <p className="mt-1 font-heading text-2xl font-bold text-gold">{money(totalVerified)}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {counts.owner_verified + counts.system_verified} verified outcome(s)
          {counts.unverified > 0 && ` · ${counts.unverified} unverified (not counted)`}
          {counts.rejected > 0 && ` · ${counts.rejected} rejected (not counted)`}
        </p>
      </div>

      {/* Each proof entry */}
      {proofEntries.map((proof, idx) => {
        const tier = getVerificationTier(proof);
        const owner = tierOwner(tier);
        const revenue = Number(proof.revenue_attributed || 0);
        const isVerified = tier === 'owner_verified' || tier === 'system_verified';
        const isRejected = tier === 'rejected';

        const Icon = tier === 'system_verified' ? Database :
                     tier === 'owner_verified' ? UserCheck :
                     tier === 'rejected' ? XCircle :
                     HelpCircle;

        return (
          <div key={proof.id || idx} className={`rounded-lg border p-4 ${
            isVerified ? "border-emerald-500/25 bg-emerald-500/5" :
            isRejected ? "border-red-500/25 bg-red-500/5" :
            "border-white/10 bg-white/5"
          }`}>
            {/* Verification badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${
                  isVerified ? "text-emerald-400" :
                  isRejected ? "text-red-400" :
                  "text-muted-foreground"
                }`} />
                <span className={`text-sm font-bold uppercase tracking-wider ${
                  isVerified ? "text-emerald-300" :
                  isRejected ? "text-red-300" :
                  "text-muted-foreground"
                }`}>{owner.label}</span>
              </div>
              {proof.source && proof.source !== 'real' && (
                <StatusBadge tone="slate">{proof.source}</StatusBadge>
              )}
            </div>

            {/* Explanation */}
            <p className="mt-2 text-sm text-muted-foreground">{owner.explanation}</p>

            {/* Value — only shown as proven if verified */}
            {revenue > 0 && (
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Claimed revenue</span>
                <span className={`text-sm font-semibold ${
                  isVerified ? "text-foreground" : "text-muted-foreground line-through"
                }`}>{money(revenue)}</span>
              </div>
            )}

            {/* Verification source */}
            {proof.system_verification_source && tier === 'system_verified' && (
              <p className="mt-2 text-xs text-emerald-300">
                <ShieldCheck className="mr-1 inline h-3 w-3" />
                Confirmed via {proof.system_verification_source}
              </p>
            )}

            {/* Action / what was proven */}
            {proof.action && (
              <p className="mt-2 text-xs text-muted-foreground">
                <span className="text-foreground">Action:</span> {proof.action}
              </p>
            )}

            {/* Evidence */}
            {proof.evidence && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground min-h-[44px] flex items-center">
                  Evidence details
                </summary>
                <p className="mt-1 text-muted-foreground">{proof.evidence}</p>
              </details>
            )}

            {/* Correction note for rejected */}
            {isRejected && proof.correction_notes && (
              <p className="mt-2 rounded bg-red-500/10 px-2 py-1 text-xs text-red-200">
                {proof.correction_notes}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}