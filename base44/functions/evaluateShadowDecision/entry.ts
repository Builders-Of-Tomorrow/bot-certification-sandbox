// =============================================================================
// SHADOW DECISION EVALUATION — owner/admin review of a Shadow action.
//
// This function lets an authorized owner/admin evaluate whether the agent made
// the CORRECT decision in Shadow Mode. It is NOT permission to execute the
// action — it is evaluation of decision quality.
//
// The owner can:
//   APPROVE DECISION  — record that the agent's proposed decision was correct
//   REJECT DECISION    — record that the agent's proposed decision was wrong
//   CORRECT DECISION   — record a corrected version alongside the original
//
// The original proposed action is NEVER overwritten. If corrected, both the
// original and the corrected version are preserved.
//
// SAFETY: This function performs NO external side effect. It only updates the
// evaluation field on the ShadowAction record and creates an AuditLog.
// It does NOT create ProofEntry, does NOT modify Trust Score, and does NOT
// modify autonomy_level.
// =============================================================================

import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot evaluate shadow decisions.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { shadow_action_id, decision, corrected_action, corrected_payload, reason } = body;

    if (!shadow_action_id) return Response.json({ error: 'shadow_action_id is required.' }, { status: 400 });
    if (!['approved', 'rejected', 'corrected'].includes(decision)) {
      return Response.json({ error: 'decision must be approved, rejected, or corrected.' }, { status: 400 });
    }

    const shadow = await base44.entities.ShadowAction.get(shadow_action_id).catch(() => null);
    if (!shadow) return Response.json({ error: 'Shadow action not found.' }, { status: 404 });
    assertOwner(user, shadow, 'ShadowAction');

    // Idempotency: if already evaluated, return the existing evaluation
    if (shadow.evaluation && shadow.evaluation.decision && shadow.evaluation.decision !== 'pending') {
      return Response.json({ ok: true, shadow, reused: true });
    }

    // Build the evaluation object — the original proposed_action is NEVER modified
    const evaluation = {
      decision,
      evaluated_by: user.email || user.id,
      evaluated_at: new Date().toISOString(),
      corrected_action: decision === 'corrected' ? String(corrected_action || '').slice(0, 1000) : '',
      corrected_payload: decision === 'corrected' && corrected_payload ? corrected_payload : null,
      correction_reason: String(reason || '').slice(0, 1000),
    };

    // Use updateMany with a condition to prevent race conditions
    const result = await base44.asServiceRole.entities.ShadowAction.updateMany(
      {
        id: shadow.id,
        ...(user.role !== 'admin' ? { owner_user_id: user.id } : {}),
      },
      {
        $set: { evaluation },
      }
    );

    if (result?.updated !== 1) {
      return Response.json({ error: 'Shadow action changed. Reload and try again.' }, { status: 409 });
    }

    const updated = await base44.entities.ShadowAction.get(shadow_action_id);

    // Audit — record the evaluation (no external side effect)
    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: shadow.business_profile_id || '',
      mission_id: shadow.mission_id || '',
      actor: user.email || user.id,
      action: 'shadow_decision_evaluated',
      tool: 'evaluate_shadow_decision',
      input_summary: `shadow ${shadow.id}: ${decision}`,
      decision,
      result: decision,
      external_id: shadow.id,
    }).catch(() => {});

    return Response.json({ ok: true, shadow: updated, decision });
  } catch (error) {
    return Response.json({ error: error?.message || 'Could not evaluate shadow decision.' }, { status: error?.status || 500 });
  }
}