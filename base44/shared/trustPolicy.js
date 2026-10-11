// Centralized Trust Policy — Proof → Trust weighting configuration.
//
// Proof determines Trust. Trust determines Autonomy.
// This file is the SINGLE source of truth for how Proof verification quality
// translates to Trust Score deltas. No other file should hard-code proof-related
// trust weights.
//
// CORE RULE:
//   system_verified  = strongest positive evidence
//   owner_verified   = valid positive, lower confidence than system-verified
//   unverified       = NO positive trust from BOT's own claim of success
//   rejected         = negative trust evidence
//   corrected        = follows rejected logic (corrected/disputed = rejected)
//
// Owner → System is an EVIDENCE UPGRADE, not a second success.
// The incremental delta is always (weight(newTier) - weight(appliedTier)),
// so upgrading owner_verified → system_verified applies only the difference,
// never the full system_verified weight again.

export const PROOF_TRUST_WEIGHTS = {
  potential: 0,             // speculative — no trust impact
  unverified: 0,            // BOT claim only — no positive trust
  owner_verified: 1,        // owner confirmed — capped at +1 (Rule 4)
  system_verified: 4,      // independently confirmed — strongest positive
  rejected: -5,            // outcome rejected/disputed — negative
};

// Weight for a verification tier, with fallback for legacy entries.
export function proofTierWeight(tier) {
  if (!tier) return 0;
  return PROOF_TRUST_WEIGHTS[tier] != null ? PROOF_TRUST_WEIGHTS[tier] : 0;
}

// Compute the incremental trust delta for a tier transition.
// This is the core idempotency mechanism: the delta is always the DIFFERENCE
// between the new tier's weight and the tier at which trust was last applied.
// Re-processing the same tier → delta 0 (idempotent).
// Owner → System → only the evidence-quality difference, not a second success.
export function proofTrustDelta(appliedTier, newTier) {
  const baseWeight = proofTierWeight(appliedTier);
  const newWeight = proofTierWeight(newTier);
  return newWeight - baseWeight;
}

// Legacy trust weights retained for reference / future wiring.
// These are NOT used by the Proof → Trust path yet.
export const TRUST_WEIGHTS = {
  rollback: -5,            // mission rolled back (used by rollbackMission)
  owner_override: -2,      // owner overrode a BOT recommendation
};