import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { assertOwner } from '../../shared/fieldSecurity.js';
import {
  AUTONOMY_RANK,
  LEVEL_LABELS,
  getUpgradeThresholds,
} from '../../shared/autonomyPolicy.js';
import { maxAutonomyFor } from '../../shared/trust.js';
import { gatherAutonomyEvidence, checkUpgradeEligibility } from '../../shared/autonomyEvidence.js';

// Evaluate whether a TrustProfile is eligible for an autonomy upgrade.
//
// READ-ONLY with respect to autonomy_level:
//   - Does NOT change autonomy_level.
//   - Stores the recommendation in `autonomy_recommendation` for UI display.
//   - Records an AuditLog entry.
//
// Returns: current_level, eligible_next_level, eligible, reasons,
//          blocking_conditions, evidence_summary, recommendation.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot evaluate autonomy.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const trustProfileId = String(body.trust_profile_id || '').trim();
    if (!trustProfileId) return Response.json({ error: 'trust_profile_id is required.' }, { status: 400 });

    const trust = await base44.entities.TrustProfile.get(trustProfileId).catch(() => null);
    if (!trust) return Response.json({ error: 'Trust profile not found.' }, { status: 404 });
    assertOwner(user, trust, 'TrustProfile');

    const evidenceSummary = await gatherAutonomyEvidence(base44, trust);

    const currentLevel = trust.autonomy_level || 'observe';
    const currentRank = AUTONOMY_RANK[currentLevel] ?? 0;
    const nextLevel = currentRank < 3
      ? Object.keys(AUTONOMY_RANK).find((l) => AUTONOMY_RANK[l] === currentRank + 1)
      : null;

    if (!nextLevel) {
      return Response.json({
        ok: true,
        current_level: currentLevel,
        current_level_label: LEVEL_LABELS[currentLevel] || currentLevel,
        eligible_next_level: null,
        eligible: false,
        reasons: ['Already at the highest autonomy level for this capability.'],
        blocking_conditions: ['Cannot upgrade beyond managed_autopilot.'],
        evidence_summary: evidenceSummary,
      });
    }

    // ── MAX_AUTONOMY ceiling check ──────────────────────────────────────
    // A capability may be capped below managed_autopilot. If the proposed
    // next level exceeds the capability's MAX_AUTONOMY, BOT must NOT
    // recommend it — the approval layer would reject it anyway. This keeps
    // the recommendation layer honest: BOT never recommends authority that
    // policy will not permit.
    //
    // Uses the SAME maxAutonomyFor() source as approveAutonomyUpgrade —
    // no second capability ceiling map.
    const maxAuto = maxAutonomyFor(trust.capability);
    if (AUTONOMY_RANK[nextLevel] > AUTONOMY_RANK[maxAuto]) {
      // Current level is already at the capability's maximum permitted
      // autonomy. This is not an error — policy intentionally prevents
      // further authority for this capability.
      const ceilingReason = `Capability '${trust.capability}' is capped at '${maxAuto}' and cannot advance to '${nextLevel}'.`;
      const now = new Date().toISOString();
      const recommendation = {
        evaluated_at: now,
        evaluated_by: user.email || user.id,
        current_level: currentLevel,
        eligible_next_level: null,
        eligible: false,
        at_maximum: true,
        max_autonomy: maxAuto,
        max_autonomy_label: LEVEL_LABELS[maxAuto] || maxAuto,
        reasons: [`Capability '${trust.capability}' is at its maximum permitted autonomy ('${maxAuto}').`],
        blocking_conditions: [ceilingReason],
        evidence_summary: evidenceSummary,
      };

      await base44.asServiceRole.entities.TrustProfile.update(trust.id, {
        autonomy_recommendation: recommendation,
        last_reviewed: now,
      }).catch(() => {});

      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: trust.business_profile_id || '',
        trust_profile_id: trust.id,
        actor: user.email || user.id,
        action: 'autonomy_eligibility_evaluated',
        tool: 'evaluate_autonomy_eligibility',
        input_summary: `${trust.capability}: at maximum (${maxAuto})`,
        decision: 'at_maximum',
        evidence: JSON.stringify({ max_autonomy: maxAuto, shadow: evidenceSummary.shadow }),
        result: `at maximum autonomy ${maxAuto} for ${trust.capability}`,
        external_id: trust.id,
      }).catch(() => {});

      return Response.json({
        ok: true,
        current_level: currentLevel,
        current_level_label: LEVEL_LABELS[currentLevel] || currentLevel,
        eligible_next_level: null,
        eligible: false,
        at_maximum: true,
        max_autonomy: maxAuto,
        max_autonomy_label: LEVEL_LABELS[maxAuto] || maxAuto,
        reasons: [`Capability '${trust.capability}' is at its maximum permitted autonomy ('${maxAuto}').`],
        blocking_conditions: [ceilingReason],
        evidence_summary: evidenceSummary,
        recommendation,
      });
    }

    const thresholds = getUpgradeThresholds(currentLevel, nextLevel);
    if (!thresholds) {
      return Response.json({
        ok: true,
        current_level: currentLevel,
        current_level_label: LEVEL_LABELS[currentLevel] || currentLevel,
        eligible_next_level: nextLevel,
        eligible: false,
        reasons: ['No upgrade path defined for this level transition.'],
        blocking_conditions: ['Invalid upgrade path.'],
        evidence_summary: evidenceSummary,
      });
    }

    const { violations, reasons } = checkUpgradeEligibility(evidenceSummary, thresholds);
    const eligible = violations.length === 0;
    const now = new Date().toISOString();

    const recommendation = {
      evaluated_at: now,
      evaluated_by: user.email || user.id,
      current_level: currentLevel,
      eligible_next_level: nextLevel,
      eligible,
      reasons,
      blocking_conditions: violations,
      evidence_summary: evidenceSummary,
    };

    // Store the recommendation on the TrustProfile (does NOT change autonomy_level)
    await base44.asServiceRole.entities.TrustProfile.update(trust.id, {
      autonomy_recommendation: recommendation,
      last_reviewed: now,
    }).catch(() => {});

    // Audit trail
    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: trust.business_profile_id || '',
      trust_profile_id: trust.id,
      actor: user.email || user.id,
      action: 'autonomy_eligibility_evaluated',
      tool: 'evaluate_autonomy_eligibility',
      input_summary: `${trust.capability}: ${currentLevel} → ${nextLevel} (${eligible ? 'eligible' : 'blocked'})`,
      decision: eligible ? 'eligible' : 'blocked',
      evidence: JSON.stringify({ reasons: reasons.slice(0, 3), blocking: violations.slice(0, 3), shadow: evidenceSummary.shadow }),
      result: eligible ? `eligible for ${nextLevel}` : `blocked: ${violations.length} condition(s)`,
      external_id: trust.id,
    }).catch(() => {});

    return Response.json({
      ok: true,
      current_level: currentLevel,
      current_level_label: LEVEL_LABELS[currentLevel] || currentLevel,
      eligible_next_level: nextLevel,
      eligible_next_level_label: LEVEL_LABELS[nextLevel] || nextLevel,
      eligible,
      reasons,
      blocking_conditions: violations,
      evidence_summary: evidenceSummary,
      recommendation,
    });
  } catch (error: any) {
    return Response.json({ error: error.message || 'Could not evaluate autonomy eligibility.' }, { status: error?.status || 500 });
  }
}