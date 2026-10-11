import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { assertOwner } from '../../shared/fieldSecurity.js';
import {
  AUTONOMY_RANK,
  LEVEL_LABELS,
  getUpgradeThresholds,
} from '../../shared/autonomyPolicy.js';
import { maxAutonomyFor } from '../../shared/trust.js';
import { gatherAutonomyEvidence, checkUpgradeEligibility } from '../../shared/autonomyEvidence.js';

// Approve an autonomy upgrade for a TrustProfile.
//
// SAFETY RULES:
//   1. Admin-only — a normal client CANNOT directly change autonomy_level.
//   2. The upgrade MUST pass the eligibility policy (re-evaluated LIVE).
//   3. The new level MUST NOT exceed MAX_AUTONOMY for the capability.
//   4. Hard guardrails (trust_ceiling, allowed_spend, max_risk_score,
//      prohibited_actions, required approvals) are NOT touched.
//   5. Idempotent — re-approving the same level is a no-op.
//   6. Full audit trail is recorded.
//
// This function does NOT auto-upgrade. It requires explicit admin approval.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Only admins can approve autonomy upgrades.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const trustProfileId = String(body.trust_profile_id || '').trim();
    const newLevel = String(body.new_level || '').trim();
    const reason = String(body.reason || '').trim();
    if (!trustProfileId) return Response.json({ error: 'trust_profile_id is required.' }, { status: 400 });
    if (!newLevel) return Response.json({ error: 'new_level is required.' }, { status: 400 });
    if (!AUTONOMY_RANK.hasOwnProperty(newLevel)) return Response.json({ error: `new_level must be one of: ${Object.keys(AUTONOMY_RANK).join(', ')}` }, { status: 400 });

    const trust = await base44.entities.TrustProfile.get(trustProfileId).catch(() => null);
    if (!trust) return Response.json({ error: 'Trust profile not found.' }, { status: 404 });
    assertOwner(user, trust, 'TrustProfile');

    const currentLevel = trust.autonomy_level || 'observe';

    // Idempotent: already at this level
    if (currentLevel === newLevel) {
      return Response.json({ ok: true, idempotent: true, autonomy_level: newLevel, trust });
    }

    // Must be an upgrade (one step at a time)
    if (AUTONOMY_RANK[newLevel] < AUTONOMY_RANK[currentLevel]) {
      return Response.json({ error: 'This function only approves upgrades. Use the Trust page to set a lower level.' }, { status: 400 });
    }
    if (AUTONOMY_RANK[newLevel] > AUTONOMY_RANK[currentLevel] + 1) {
      return Response.json({ error: 'Autonomy can only be upgraded one level at a time.' }, { status: 400 });
    }

    // Must not exceed MAX_AUTONOMY for the capability
    const maxAuto = maxAutonomyFor(trust.capability);
    if (AUTONOMY_RANK[newLevel] > AUTONOMY_RANK[maxAuto]) {
      return Response.json({ error: `Cannot exceed maximum autonomy "${maxAuto}" for capability "${trust.capability}".` }, { status: 403 });
    }

    // Re-evaluate eligibility LIVE (stored recommendation is untrusted)
    const thresholds = getUpgradeThresholds(currentLevel, newLevel);
    if (!thresholds) {
      return Response.json({ error: 'No upgrade path defined for this level transition.' }, { status: 400 });
    }

    const evidence = await gatherAutonomyEvidence(base44, trust);
    const { violations } = checkUpgradeEligibility(evidence, thresholds);

    if (violations.length > 0) {
      return Response.json({
        error: 'Autonomy upgrade is not eligible based on current evidence.',
        violations,
      }, { status: 403 });
    }

    const now = new Date().toISOString();
    const prevLevel = currentLevel;

    // Apply the upgrade — autonomy_level ONLY, guardrails untouched
    const updated = await base44.asServiceRole.entities.TrustProfile.update(trust.id, {
      autonomy_level: newLevel,
      last_reviewed: now,
      downgrade_reason: '',
      autonomy_recommendation: {
        ...(trust.autonomy_recommendation || {}),
        approved_at: now,
        approved_by: user.email || user.id,
        approved_from: prevLevel,
        approved_to: newLevel,
        approval_reason: reason || `Admin approved upgrade from ${prevLevel} to ${newLevel}.`,
      },
    });

    // Full audit trail
    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: trust.business_profile_id || '',
      trust_profile_id: trust.id,
      actor: user.email || user.id,
      action: 'autonomy_upgrade_approved',
      tool: 'approve_autonomy_upgrade',
      input_summary: `${trust.capability}: ${prevLevel} → ${newLevel}`,
      decision: 'approved',
      evidence: reason || `Admin approved upgrade from ${prevLevel} to ${newLevel}.`,
      result: `autonomy ${prevLevel} → ${newLevel}`,
      external_id: trust.id,
    });

    return Response.json({
      ok: true,
      previous_level: prevLevel,
      new_level: newLevel,
      new_level_label: LEVEL_LABELS[newLevel] || newLevel,
      trust: updated,
    });
  } catch (error: any) {
    return Response.json({ error: error.message || 'Could not approve autonomy upgrade.' }, { status: error?.status || 500 });
  }
}