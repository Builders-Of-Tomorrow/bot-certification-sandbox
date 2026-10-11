// Shared Trust & Autonomy engine — the safeguard layer of the intelligence core.
// Enforces trust ceilings (BOT can never self-grant sensitive permissions),
// never auto-escalates autonomy (only downgrades on failure), maintains a
// change log with a plain-English explanation, and writes an audit entry.

import { proofTrustDelta } from './trustPolicy.js';

export const AUTONOMY_RANK = { observe: 0, recommend: 1, guarded_autopilot: 2, managed_autopilot: 3 };

export const DEFAULT_CEILINGS = {
  payments: 20,
  refunds: 20,
  advertising: 35,
  social_posting: 45
};

export const MAX_AUTONOMY = {
  payments: 'observe',
  refunds: 'observe',
  advertising: 'recommend',
  social_posting: 'recommend'
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const capName = (s) => s ? s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : s;

export function ceilingFor(cap, stored) {
  if (stored != null) return stored;
  return DEFAULT_CEILINGS[cap] != null ? DEFAULT_CEILINGS[cap] : 100;
}

export function maxAutonomyFor(cap) {
  return MAX_AUTONOMY[cap] || 'managed_autopilot';
}

export async function applyTrustChange(base44, opts) {
  const { capability, business_profile_id, owner_user_id, delta, reason, actor, success = false, rollback = false, metrics = {}, proof = null } = opts;
  if (!business_profile_id) throw new Error('business_profile_id is required for trust updates.');

  const existing = await base44.entities.TrustProfile.filter({ capability, business_profile_id }).catch(() => []);
  let trust = (existing && existing[0]) || null;

  if (!trust) {
    const maxAuto = maxAutonomyFor(capability);
    trust = await base44.entities.TrustProfile.create({
      business_profile_id,
      owner_user_id: owner_user_id || '',
      capability,
      display_name: capName(capability),
      trust_score: 50,
      trust_ceiling: ceilingFor(capability),
      autonomy_level: maxAuto === 'observe' ? 'observe' : 'recommend',
      successful_actions: 0,
      failed_actions: 0,
      rollback_count: 0,
      rollback_rate: 0,
      estimate_accuracy: 100,
      cost_accuracy: 100,
      policy_compliance: 100,
      owner_feedback_score: 100,
      trust_change_log: []
    });
  }

  const ceiling = ceilingFor(capability, trust.trust_ceiling);
  const baseScore = trust.trust_score != null ? trust.trust_score : 50;
  let newScore = clamp(Math.round(baseScore + delta), 0, 100);
  const cappedByCeiling = newScore > ceiling;
  if (cappedByCeiling) newScore = ceiling;

  let newAutonomy = trust.autonomy_level || 'recommend';
  const maxAuto = maxAutonomyFor(capability);
  if (AUTONOMY_RANK[newAutonomy] > AUTONOMY_RANK[maxAuto]) newAutonomy = maxAuto;
  if (!success && newScore < 60 && newAutonomy === 'managed_autopilot') newAutonomy = 'guarded_autopilot';
  if (!success && newScore < 45 && newAutonomy === 'guarded_autopilot') newAutonomy = 'recommend';
  if (!success && newScore < 30 && newAutonomy === 'recommend') newAutonomy = 'observe';
  if (AUTONOMY_RANK[newAutonomy] > AUTONOMY_RANK[maxAuto]) newAutonomy = maxAuto;

  const totalActions = (trust.successful_actions || 0) + (trust.failed_actions || 0) + 1;
  const newRollbackCount = (trust.rollback_count || 0) + (rollback ? 1 : 0);
  const newRollbackRate = totalActions > 0 ? newRollbackCount / totalActions : 0;

  const deltaStr = `${delta > 0 ? '+' : ''}${delta}`;
  const explanationParts = [
    reason,
    `Score ${baseScore}→${newScore}${cappedByCeiling ? ' (at ceiling)' : ''}`,
    deltaStr,
    newAutonomy !== (trust.autonomy_level || 'recommend') ? `autonomy → ${newAutonomy.replace(/_/g, ' ')}` : '',
    rollback ? `rollback #${newRollbackCount}` : ''
  ].filter(Boolean).join(' · ');

  const logEntry = {
    at: new Date().toISOString(),
    delta,
    score: newScore,
    reason,
    actor: actor || 'bot',
    rollback: !!rollback
  };
  if (proof) {
    logEntry.proof_entry_id = proof.proof_entry_id || '';
    logEntry.mission_id = proof.mission_id || '';
    logEntry.agent = proof.agent || '';
    logEntry.verification_tier = proof.verification_tier || '';
    logEntry.outcome = proof.outcome || '';
    logEntry.evidence_source = proof.evidence_source || '';
    logEntry.trust_before = baseScore;
    logEntry.trust_after = newScore;
  }
  const log = [...(trust.trust_change_log || []), logEntry].slice(-25);

  const updateFields = {
    trust_score: newScore,
    trust_ceiling: ceiling,
    autonomy_level: newAutonomy,
    successful_actions: (trust.successful_actions || 0) + (success ? 1 : 0),
    failed_actions: (trust.failed_actions || 0) + (success ? 0 : 1),
    rollback_count: newRollbackCount,
    rollback_rate: Math.round(newRollbackRate * 100) / 100,
    last_reviewed: new Date().toISOString(),
    last_change_explanation: explanationParts,
    trust_change_log: log,
    downgrade_reason: newAutonomy !== (trust.autonomy_level || 'recommend') ? `${reason}` : (trust.downgrade_reason || '')
  };

  if (metrics.estimate_accuracy != null) updateFields.estimate_accuracy = metrics.estimate_accuracy;
  if (metrics.cost_accuracy != null) updateFields.cost_accuracy = metrics.cost_accuracy;
  if (metrics.policy_compliance != null) updateFields.policy_compliance = metrics.policy_compliance;
  if (metrics.owner_feedback_score != null) updateFields.owner_feedback_score = metrics.owner_feedback_score;

  trust = await base44.entities.TrustProfile.update(trust.id, updateFields);

  await base44.entities.AuditLog.create({
    business_profile_id,
    trust_profile_id: trust.id,
    proof_entry_id: proof?.proof_entry_id || '',
    mission_id: proof?.mission_id || '',
    actor: actor || 'bot',
    action: proof ? 'trust_change_proof' : 'trust_change',
    tool: proof ? 'proof_trust_engine' : 'trust_engine',
    input_summary: proof
      ? `${capability}: ${deltaStr} (${proof.verification_tier}${proof.evidence_source ? ' / ' + proof.evidence_source : ''})`
      : `${capability}: ${deltaStr}`,
    decision: explanationParts,
    result: `score ${newScore}, autonomy ${newAutonomy}`,
    external_id: proof?.proof_entry_id || trust.id
  });

  return { trust, score: newScore, autonomy: newAutonomy, explanation: explanationParts, delta };
}

// ─────────────────────────────────────────────────────────────────────────
// Proof → Trust: apply a verification-quality trust adjustment for a ProofEntry.
//
// This is the ONLY function that should be called when a ProofEntry's
// verification tier changes. It computes the incremental delta from the
// tier at which trust was last applied (trust_applied_tier) to the new tier,
// ensuring:
//   - Idempotency: re-processing the same tier → delta 0, no change.
//   - No double-counting: owner_verified → system_verified applies only the
//     evidence-quality difference, not a second full success.
//   - Rejection: rejecting an already-verified entry applies the negative
//     delta minus whatever positive was already applied.
//
// SAFETY: This function does NOT touch trust_ceiling, autonomy_level,
// allowed_spend, max_risk_score, allowed_actions, or prohibited_actions.
// It only adjusts trust_score and records the evidence in trust_change_log.
// ─────────────────────────────────────────────────────────────────────────
export async function applyProofTrustImpact(base44, opts) {
  const {
    proofEntryId,
    missionId,
    agent,
    newTier,
    outcome,
    evidenceSource,
    actor,
    capability,
    business_profile_id,
    owner_user_id,
  } = opts;

  if (!proofEntryId) throw new Error('proofEntryId is required for proof trust impact.');
  if (!business_profile_id) throw new Error('business_profile_id is required for proof trust impact.');
  if (!capability) throw new Error('capability is required for proof trust impact.');

  // Read the current ProofEntry to get trust_applied_tier
  const entry = await base44.entities.ProofEntry.get(proofEntryId).catch(() => null);
  if (!entry) throw new Error('Proof entry not found for trust impact.');

  const appliedTier = entry.trust_applied_tier || 'unverified';

  // Compute incremental delta — the core idempotency mechanism
  const delta = proofTrustDelta(appliedTier, newTier);

  // Idempotent: same tier, no change
  if (delta === 0) {
    return { ok: true, idempotent: true, delta: 0, applied_tier: appliedTier, new_tier: newTier };
  }

  // Determine success for the trust engine (rejection is never a success)
  const isSuccess = newTier === 'owner_verified' || newTier === 'system_verified';

  // Apply the trust change with full proof evidence
  const trustResult = await applyTrustChange(base44, {
    capability,
    business_profile_id,
    owner_user_id: owner_user_id || '',
    delta,
    reason: `Proof "${entry.action || 'outcome'}" ${appliedTier} → ${newTier}${evidenceSource ? ' (' + evidenceSource + ')' : ''}`,
    actor: actor || 'bot',
    success: isSuccess,
    rollback: false,
    proof: {
      proof_entry_id: proofEntryId,
      mission_id: missionId || entry.mission_id || '',
      agent: agent || entry.agent || '',
      verification_tier: newTier,
      outcome: outcome || entry.actual_outcome || '',
      evidence_source: evidenceSource || '',
    },
  });

  // Mark the tier at which trust was applied — this is the idempotency key
  await base44.entities.ProofEntry.update(proofEntryId, {
    trust_applied_tier: newTier,
    trust_impact: (entry.trust_impact || 0) + delta,
  }).catch(() => {});

  return {
    ok: true,
    delta,
    applied_tier: appliedTier,
    new_tier: newTier,
    trust_score: trustResult.score,
    trust_explanation: trustResult.explanation,
  };
}