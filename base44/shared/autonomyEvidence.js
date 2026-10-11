// Shared evidence-gathering for autonomy eligibility evaluation.
// Used by both evaluateAutonomyEligibility and approveAutonomyUpgrade
// to ensure the live re-evaluation in the approval function uses the
// exact same logic as the evaluation function.

import { getVerificationTier } from './proofVerification.js';
import { SHADOW_LOOKBACK_DAYS } from './autonomyPolicy.js';

const RECENT_WINDOW_DAYS = 30;

// Gather all evidence needed for autonomy eligibility evaluation.
// Returns a plain object — no side effects, no entity writes.
export async function gatherAutonomyEvidence(base44, trust) {
  const bpId = trust.business_profile_id || '';
  if (!bpId) throw new Error('Trust profile has no business workspace.');

  const windowMs = RECENT_WINDOW_DAYS * 86400000;
  const since = new Date(Date.now() - windowMs);

  const [proofs, missions, rollbacks, approvals, shadowActions] = await Promise.all([
    base44.entities.ProofEntry.filter({ business_profile_id: bpId }, '-created_date', 500).catch(() => []),
    base44.entities.Mission.filter({ business_profile_id: bpId, is_sample: false }, '-updated_date', 200).catch(() => []),
    base44.entities.Rollback.filter({ business_profile_id: bpId }, '-created_date', 100).catch(() => []),
    base44.entities.Approval.filter({ business_profile_id: bpId }, '-created_date', 200).catch(() => []),
    // Shadow evidence is capability-specific: only ShadowActions matching this
    // TrustProfile's capability count toward its autonomy eligibility.
    base44.entities.ShadowAction.filter({ business_profile_id: bpId, capability: trust.capability }, '-created_date', 500).catch(() => []),
  ]);

  // Filter proofs linked to this capability's missions
  const missionIds = new Set((missions || []).map((m) => m.id));
  const capabilityProofs = (proofs || []).filter((p) => p.mission_id && missionIds.has(p.mission_id));

  // Verified successful missions
  const completedMissions = (missions || []).filter((m) =>
    ['completed', 'partially_successful'].includes(m.status) && m.name !== 'Complete onboarding'
  );
  const verifiedProofs = capabilityProofs.filter((p) => {
    const tier = getVerificationTier(p);
    return tier === 'owner_verified' || tier === 'system_verified';
  });
  const verifiedMissionIds = new Set(verifiedProofs.map((p) => p.mission_id).filter(Boolean));
  const verifiedMissions = completedMissions.filter((m) => verifiedMissionIds.has(m.id));

  // Verification quality
  const tierCounts = { owner_verified: 0, system_verified: 0 };
  for (const p of verifiedProofs) {
    const tier = getVerificationTier(p);
    if (tier === 'owner_verified') tierCounts.owner_verified++;
    else if (tier === 'system_verified') tierCounts.system_verified++;
  }
  const verificationQuality = tierCounts.system_verified > 0 ? 'system_verified' : tierCounts.owner_verified > 0 ? 'owner_verified' : 'unverified';

  // Recent evidence (in window)
  const recentFailures = (missions || []).filter((m) =>
    m.status === 'failed' && m.name !== 'Complete onboarding' && new Date(m.updated_date) >= since
  );
  const recentRollbacks = (rollbacks || []).filter((r) => new Date(r.created_date) >= since);
  const rejectedProof = capabilityProofs.filter((p) =>
    getVerificationTier(p) === 'rejected' && new Date(p.created_date) >= since
  );
  const correctedProof = capabilityProofs.filter((p) =>
    p.disputed === true && new Date(p.updated_date) >= since
  );

  // Approval history
  const pendingApprovals = (approvals || []).filter((a) => a.status === 'pending');
  const rejectedApprovals = (approvals || []).filter((a) =>
    a.status === 'rejected' && new Date(a.decided_at || a.created_date) >= since
  );

  // ── Shadow decision evidence ──────────────────────────────────────────
  // Only owner/admin-EVALUATED ShadowActions count as decision-quality evidence.
  // Pending ShadowActions (decision === 'pending') never count — they represent
  // proposals the owner has not yet reviewed.
  //
  // Recency: only ShadowActions evaluated within SHADOW_LOOKBACK_DAYS count.
  // Historical ShadowActions remain stored and auditable but fall outside
  // the current eligibility window.
  //
  // Capability scoping: the filter above already restricts to this
  // TrustProfile's capability. Shadow evidence for one capability (e.g.
  // lead_follow_up) cannot qualify a different capability (e.g. payments).
  const shadowSince = new Date(Date.now() - SHADOW_LOOKBACK_DAYS * 86400000);
  const evaluatedShadows = (shadowActions || []).filter((s) => {
    const decision = s.evaluation?.decision;
    if (!decision || decision === 'pending') return false;
    const evalDate = s.evaluation?.evaluated_at
      ? new Date(s.evaluation.evaluated_at)
      : new Date(s.created_date);
    return evalDate >= shadowSince;
  });

  const shadowApproved = evaluatedShadows.filter((s) => s.evaluation?.decision === 'approved');
  const shadowRejected = evaluatedShadows.filter((s) => s.evaluation?.decision === 'rejected');
  const shadowCorrected = evaluatedShadows.filter((s) => s.evaluation?.decision === 'corrected');
  const shadowWouldAllow = evaluatedShadows.filter((s) => s.would_allow === true);
  const shadowWouldBlock = evaluatedShadows.filter((s) => s.would_allow === false);

  // Consecutive approved — count from most recent backward
  const sortedByEvalDate = [...evaluatedShadows].sort((a, b) => {
    const aDate = new Date(a.evaluation?.evaluated_at || a.created_date);
    const bDate = new Date(b.evaluation?.evaluated_at || b.created_date);
    return bDate - aDate;
  });
  let consecutiveApproved = 0;
  for (const s of sortedByEvalDate) {
    if (s.evaluation?.decision === 'approved') consecutiveApproved++;
    else break;
  }

  const totalEvaluated = evaluatedShadows.length;
  const round1 = (n) => Math.round(n * 10) / 10;
  const shadowApprovalRate = totalEvaluated > 0 ? round1((shadowApproved.length / totalEvaluated) * 100) : 0;
  const shadowRejectionRate = totalEvaluated > 0 ? round1((shadowRejected.length / totalEvaluated) * 100) : 0;
  const shadowCorrectionRate = totalEvaluated > 0 ? round1((shadowCorrected.length / totalEvaluated) * 100) : 0;

  return {
    trust_score: trust.trust_score || 0,
    trust_ceiling: trust.trust_ceiling ?? 100,
    verified_missions: verifiedMissions.length,
    verification_quality: verificationQuality,
    owner_verified_count: tierCounts.owner_verified,
    system_verified_count: tierCounts.system_verified,
    recent_failures: recentFailures.length,
    recent_rollbacks: recentRollbacks.length,
    owner_overrides: trust.owner_overrides || 0,
    rejected_proof: rejectedProof.length,
    corrected_proof: correctedProof.length,
    pending_approvals: pendingApprovals.length,
    rejected_approvals: rejectedApprovals.length,
    successful_actions: trust.successful_actions || 0,
    failed_actions: trust.failed_actions || 0,
    rollback_count: trust.rollback_count || 0,
    // Shadow decision evidence — NEVER creates Proof, NEVER changes Trust Score.
    // Only influences autonomy eligibility/recommendation.
    shadow: {
      total_evaluated: totalEvaluated,
      approved: shadowApproved.length,
      rejected: shadowRejected.length,
      corrected: shadowCorrected.length,
      approval_rate: shadowApprovalRate,
      rejection_rate: shadowRejectionRate,
      correction_rate: shadowCorrectionRate,
      consecutive_approved: consecutiveApproved,
      would_allow: shadowWouldAllow.length,
      would_block: shadowWouldBlock.length,
      lookback_days: SHADOW_LOOKBACK_DAYS,
      capability: trust.capability,
    },
  };
}

// Check evidence against upgrade thresholds. Returns { violations, reasons }.
export function checkUpgradeEligibility(evidence, thresholds) {
  const violations = [];
  const reasons = [];

  if (evidence.trust_score >= thresholds.min_trust_score)
    reasons.push(`Trust score ${evidence.trust_score} meets threshold ${thresholds.min_trust_score}.`);
  else
    violations.push(`Trust score ${evidence.trust_score} below required ${thresholds.min_trust_score}.`);

  if (evidence.verified_missions >= thresholds.min_verified_missions)
    reasons.push(`${evidence.verified_missions} verified successful Mission(s) (threshold: ${thresholds.min_verified_missions}).`);
  else
    violations.push(`Only ${evidence.verified_missions} verified successful Mission(s) — need ${thresholds.min_verified_missions}.`);

  const tierOk = tierMeetsMinimumCheck(evidence.verification_quality, thresholds.min_verified_tier);
  if (tierOk)
    reasons.push(`Verification quality "${evidence.verification_quality}" meets minimum "${thresholds.min_verified_tier}".`);
  else
    violations.push(`Verification quality "${evidence.verification_quality}" below required "${thresholds.min_verified_tier}".`);

  if (evidence.recent_failures <= thresholds.max_recent_failures)
    reasons.push(`${evidence.recent_failures} recent failure(s) within limit ${thresholds.max_recent_failures}.`);
  else
    violations.push(`${evidence.recent_failures} recent failure(s) exceed limit ${thresholds.max_recent_failures}.`);

  if (evidence.recent_rollbacks <= thresholds.max_recent_rollbacks)
    reasons.push(`${evidence.recent_rollbacks} recent rollback(s) within limit ${thresholds.max_recent_rollbacks}.`);
  else
    violations.push(`${evidence.recent_rollbacks} recent rollback(s) exceed limit ${thresholds.max_recent_rollbacks}.`);

  if (evidence.rejected_proof <= thresholds.max_rejected_proof)
    reasons.push(`${evidence.rejected_proof} rejected proof(s) within limit ${thresholds.max_rejected_proof}.`);
  else
    violations.push(`${evidence.rejected_proof} rejected proof(s) exceed limit ${thresholds.max_rejected_proof}.`);

  if (evidence.corrected_proof <= thresholds.max_corrected_proof)
    reasons.push(`${evidence.corrected_proof} corrected/disputed proof(s) within limit ${thresholds.max_corrected_proof}.`);
  else
    violations.push(`${evidence.corrected_proof} corrected/disputed proof(s) exceed limit ${thresholds.max_corrected_proof}.`);

  if (evidence.owner_overrides <= thresholds.max_owner_overrides)
    reasons.push(`${evidence.owner_overrides} owner override(s) within limit ${thresholds.max_owner_overrides}.`);
  else
    violations.push(`${evidence.owner_overrides} owner override(s) exceed limit ${thresholds.max_owner_overrides}.`);

  // ── Shadow decision evidence checks ──────────────────────────────────
  // Shadow evidence demonstrates decision quality but NEVER changes Trust
  // Score. It only affects eligibility for autonomy upgrade.
  const shadow = evidence.shadow || {};
  if (thresholds.min_shadow_decisions != null) {
    if (shadow.total_evaluated >= thresholds.min_shadow_decisions)
      reasons.push(`${shadow.total_evaluated} evaluated Shadow decision(s) (threshold: ${thresholds.min_shadow_decisions}).`);
    else
      violations.push(`Only ${shadow.total_evaluated} evaluated Shadow decision(s) — need ${thresholds.min_shadow_decisions}.`);
  }

  if (thresholds.min_shadow_approval_rate != null) {
    if (shadow.approval_rate >= thresholds.min_shadow_approval_rate)
      reasons.push(`Shadow approval rate ${shadow.approval_rate}% meets threshold ${thresholds.min_shadow_approval_rate}%.`);
    else
      violations.push(`Shadow approval rate ${shadow.approval_rate || 0}% below required ${thresholds.min_shadow_approval_rate}%.`);
  }

  if (thresholds.max_shadow_rejections != null) {
    if (shadow.rejected <= thresholds.max_shadow_rejections)
      reasons.push(`${shadow.rejected} rejected Shadow decision(s) within limit ${thresholds.max_shadow_rejections}.`);
    else
      violations.push(`${shadow.rejected} rejected Shadow decision(s) exceed limit ${thresholds.max_shadow_rejections}.`);
  }

  if (thresholds.max_shadow_corrections != null) {
    if (shadow.corrected <= thresholds.max_shadow_corrections)
      reasons.push(`${shadow.corrected} corrected Shadow decision(s) within limit ${thresholds.max_shadow_corrections}.`);
    else
      violations.push(`${shadow.corrected} corrected Shadow decision(s) exceed limit ${thresholds.max_shadow_corrections}.`);
  }

  return { violations, reasons };
}

const TIER_RANK = { potential: 0, unverified: 1, owner_verified: 2, system_verified: 3, rejected: -1 };
function tierMeetsMinimumCheck(actualTier, requiredTier) {
  if (!actualTier || !requiredTier) return false;
  return (TIER_RANK[actualTier] || 0) >= (TIER_RANK[requiredTier] || 0);
}