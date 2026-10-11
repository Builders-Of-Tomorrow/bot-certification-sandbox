// Centralized Earned Autonomy Policy — Trust → Autonomy eligibility configuration.
//
// CORE RULE: Proof determines Trust. Trust determines Autonomy.
//
// This file is the SINGLE source of truth for autonomy eligibility thresholds.
// No other file should hard-code autonomy upgrade/downgrade thresholds.
//
// Autonomy increases ONLY when there is sufficient VERIFIED evidence.
// Trust Score alone NEVER automatically grants higher authority.
//
// Level mapping (no new levels — maps to existing architecture):
//   Level 0 — Observe/Shadow     → observe
//   Level 1 — Assisted           → recommend
//   Level 2 — Limited Autonomy   → guarded_autopilot
//   Level 3 — Expanded Autonomy  → managed_autopilot
//
// SAFETY: Autonomy level NEVER overrides hard guardrails:
//   - trust_ceiling
//   - prohibited_actions
//   - allowed_actions restrictions
//   - allowed_spend
//   - max_risk_score
//   - required approvals
//   - client isolation
//   - admin-only controls
//   - Safety Center rules

export const AUTONOMY_LEVELS = ['observe', 'recommend', 'guarded_autopilot', 'managed_autopilot'];

export const AUTONOMY_RANK = { observe: 0, recommend: 1, guarded_autopilot: 2, managed_autopilot: 3 };

export const LEVEL_LABELS = {
  observe: 'Observe / Shadow',
  recommend: 'Assisted',
  guarded_autopilot: 'Limited Autonomy',
  managed_autopilot: 'Expanded Autonomy',
};

// What each level permits (for audit trail and UI display)
export const LEVEL_PERMISSIONS = {
  observe: 'No autonomous external execution. May analyze, recommend, simulate, draft. Owner approval required for real actions.',
  recommend: 'May perform low-risk actions after approval. May prepare work automatically. Cannot commit money or make high-impact changes without approval.',
  guarded_autopilot: 'May execute approved categories of low-risk actions within explicit spend/risk/action boundaries. Higher-risk actions still require approval.',
  managed_autopilot: 'Broader execution inside explicitly permitted domains. Still constrained by trust ceiling, spend, risk, prohibited actions, approvals, and safety policy.',
};

// ── Shadow evidence lookback ────────────────────────────────────────────
// How far back to count owner/admin-evaluated ShadowActions for autonomy
// eligibility. Historical ShadowActions remain stored and auditable but
// fall outside eligibility calculations after this window.
export const SHADOW_LOOKBACK_DAYS = 30;

// ── Upgrade eligibility thresholds ──────────────────────────────────────
// Each step requires evidence beyond one successful Mission.
// Trust Score alone is necessary but NOT sufficient.
//
// Shadow decision evidence is REQUIRED for every upgrade step. An agent
// must demonstrate judgment in Shadow Mode before earning greater autonomy.
// Shadow evidence NEVER changes Trust Score — it only affects eligibility.
export const UPGRADE_THRESHOLDS = {
  observe_to_recommend: {
    min_trust_score: 40,
    min_verified_missions: 1,
    min_verified_tier: 'owner_verified',
    max_recent_failures: 2,
    max_recent_rollbacks: 1,
    max_rejected_proof: 1,
    max_corrected_proof: 1,
    max_owner_overrides: 3,
    recent_window_days: 30,
    // Shadow decision evidence — first step up requires minimal demonstrated judgment
    min_shadow_decisions: 3,
    min_shadow_approval_rate: 70,
    max_shadow_rejections: 1,
    max_shadow_corrections: 1,
  },
  recommend_to_guarded_autopilot: {
    min_trust_score: 60,
    min_verified_missions: 5,
    min_verified_tier: 'owner_verified',
    max_recent_failures: 1,
    max_recent_rollbacks: 1,
    max_rejected_proof: 0,
    max_corrected_proof: 0,
    max_owner_overrides: 2,
    recent_window_days: 30,
    // Shadow decision evidence — bigger step requires stronger judgment
    min_shadow_decisions: 8,
    min_shadow_approval_rate: 85,
    max_shadow_rejections: 1,
    max_shadow_corrections: 1,
  },
  guarded_autopilot_to_managed_autopilot: {
    min_trust_score: 75,
    min_verified_missions: 10,
    min_verified_tier: 'system_verified',
    max_recent_failures: 0,
    max_recent_rollbacks: 0,
    max_rejected_proof: 0,
    max_corrected_proof: 0,
    max_owner_overrides: 1,
    recent_window_days: 30,
    // Shadow decision evidence — highest step requires near-perfect judgment
    min_shadow_decisions: 15,
    min_shadow_approval_rate: 90,
    max_shadow_rejections: 0,
    max_shadow_corrections: 0,
  },
};

// ── Downgrade triggers ───────────────────────────────────────────────────
// Existing score-based downgrades are preserved in applyTrustChange().
// These are ADDITIONAL evidence-based downgrade triggers that the evaluation
// function can recommend (but do NOT auto-apply — downgrades for safety
// remain automatic via applyTrustChange on failure/rollback).
export const DOWNGRADE_TRIGGERS = {
  recent_failures_threshold: 3,
  recent_rollbacks_threshold: 2,
  rejected_proof_threshold: 2,
  corrected_proof_threshold: 2,
  recent_window_days: 30,
};

// Resolve the upgrade step key for a given current level → next level.
export function upgradeStepKey(currentLevel, nextLevel) {
  if (!AUTONOMY_RANK.hasOwnProperty(currentLevel) || !AUTONOMY_RANK.hasOwnProperty(nextLevel)) return null;
  if (AUTONOMY_RANK[nextLevel] !== AUTONOMY_RANK[currentLevel] + 1) return null;
  return `${currentLevel}_to_${nextLevel}`;
}

// Get the threshold config for a given upgrade step.
export function getUpgradeThresholds(currentLevel, nextLevel) {
  const key = upgradeStepKey(currentLevel, nextLevel);
  if (!key) return null;
  return UPGRADE_THRESHOLDS[key] || null;
}

// Check if a verification tier meets the minimum required tier.
const TIER_RANK = { potential: 0, unverified: 1, owner_verified: 2, system_verified: 3, rejected: -1 };
export function tierMeetsMinimum(actualTier, requiredTier) {
  if (!actualTier || !requiredTier) return false;
  return (TIER_RANK[actualTier] || 0) >= (TIER_RANK[requiredTier] || 0);
}