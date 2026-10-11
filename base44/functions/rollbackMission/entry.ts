import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { applyTrustChange } from '../../shared/trust.js';

const CAT_CAP = {
  sales: 'lead_follow_up', marketing: 'email_marketing', seo: 'seo', website: 'website_changes',
  reputation: 'reviews', operations: 'customer_service', competitive: 'email_marketing', financial: 'payments'
};

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot roll back missions.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { mission_id, reason, cost_recovered } = body;
    if (!mission_id) return Response.json({ error: 'mission_id is required.' }, { status: 400 });
    if (!reason || !String(reason).trim()) return Response.json({ error: 'A reason is required to roll back a mission.' }, { status: 400 });

    const mission = await base44.entities.Mission.get(mission_id).catch(() => null);
    if (!mission) return Response.json({ error: 'Mission not found.' }, { status: 404 });
    assertOwner(user, mission, 'Mission');
    if (['rolled_back', 'cancelled'].includes(mission.status)) return Response.json({ error: `Mission is already ${mission.status}.` }, { status: 409 });

    const tasks = await base44.entities.AITask.filter({ mission_id }, '-created_date', 200).catch(() => []);
    const taskIds = (tasks || []).map((t) => t.id);
    const terminalTaskStatuses = new Set(['completed', 'failed', 'cancelled', 'rejected', 'skipped']);
    const unresolvedTasks = (tasks || []).filter((task) => !terminalTaskStatuses.has(task.status));
    for (const task of unresolvedTasks) {
      assertOwner(user, task, 'AITask');
      if (task.business_profile_id !== mission.business_profile_id) return Response.json({ error: 'Task workspace mismatch.' }, { status: 403 });
      await base44.asServiceRole.entities.AITask.update(task.id, {
        status: 'cancelled',
        execution_running: false
      }).catch(() => {});
    }

    const recovered = Math.max(0, Number(cost_recovered) || 0);
    const rollback = await base44.entities.Rollback.create({
      business_profile_id: mission.business_profile_id || '', mission_id, task_ids: taskIds,
      reason: String(reason).slice(0, 1000), rollback_strategy: mission.rollback_strategy || '',
      rolled_back_by: user.email || user.id, status: 'completed', cost_recovered: recovered
    });

    await base44.asServiceRole.entities.Mission.update(mission_id, {
      status: 'rolled_back',
      outcome: `Rolled back: ${String(reason).slice(0, 400)}`,
      progress_percent: 100,
      progress: 100,
      actual_cost: mission.actual_cost
    });

    const proofs = await base44.entities.ProofEntry.filter({ mission_id, business_profile_id: mission.business_profile_id || '' }, '-created_date', 200).catch(() => []);
    for (const proof of proofs || []) {
      assertOwner(user, proof, 'ProofEntry');
      await base44.asServiceRole.entities.ProofEntry.update(proof.id, { rollback_id: rollback.id }).catch(() => {});
    }

    const opportunityId = mission.originating_opportunity_id || mission.originating_opportunity || '';
    const opp = opportunityId ? await base44.entities.Opportunity.get(opportunityId).catch(() => null) : null;
    if (opportunityId) await base44.entities.Opportunity.update(opportunityId, { mission_status: 'rejected' }).catch(() => {});
    const cap = CAT_CAP[opp?.category] || 'customer_service';
    const trust = await applyTrustChange(base44.asServiceRole, {
      capability: cap,
      business_profile_id: mission.business_profile_id,
      owner_user_id: user.id,
      delta: -5,
      reason: `Rollback of "${mission.name}": ${String(reason).slice(0, 200)}`,
      actor: user.email || user.id,
      success: false,
      rollback: true
    });

    await base44.entities.Rollback.update(rollback.id, { trust_delta: trust.delta });
    await base44.asServiceRole.entities.AuditLog.create({ business_profile_id: mission.business_profile_id || '', mission_id, opportunity_id: opportunityId, rollback_id: rollback.id, actor: user.email || user.id, action: 'mission_rolled_back', tool: 'rollback_mission', input_summary: `mission ${mission_id}: ${String(reason).slice(0, 200)}`, result: 'rolled_back', external_id: rollback.id });

    return Response.json({ ok: true, rollback, trust });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error?.status || 500 });
  }
}
