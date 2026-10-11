import { assertOwner, assertSameWorkspace } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot make owner approval decisions.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const approvalId = String(body.approval_id || '').trim();
    const decision = String(body.decision || '').trim();
    const reason = String(body.reason || '').trim();
    if (!approvalId) return Response.json({ error: 'approval_id is required.' }, { status: 400 });
    if (!['approved', 'rejected', 'modified'].includes(decision)) return Response.json({ error: 'decision must be approved, rejected, or modified.' }, { status: 400 });

    const approval = await base44.entities.Approval.get(approvalId).catch(() => null);
    if (!approval) return Response.json({ error: 'Approval not found.' }, { status: 404 });
    assertOwner(user, approval, 'Approval');
    const linkedTask = approval.task_id ? await base44.entities.AITask.get(approval.task_id).catch(() => null) : null;
    const linkedMission = approval.mission_id ? await base44.entities.Mission.get(approval.mission_id).catch(() => null) : null;
    if (approval.task_id) {
      assertOwner(user, linkedTask, 'AITask');
      assertSameWorkspace(approval, linkedTask);
      if ((linkedTask.mission_id || '') !== (approval.mission_id || '')) return Response.json({ error: 'Approval and task mission do not match.' }, { status: 403 });
    }
    if (approval.mission_id) {
      assertOwner(user, linkedMission, 'Mission');
      assertSameWorkspace(approval, linkedMission);
    }
    if (approval.status !== 'pending') return Response.json({ ok: true, approval, reused: true });

    const now = new Date();
    const decisionFields = {
      status: decision,
      owner_decision: decision,
      decision_by: user.email || user.id,
      decision_at: now.toISOString(),
      decided_date: now.toISOString().slice(0, 10),
      decision_reason: reason || `Owner ${decision} this action in BOT.`
    };
    const saved = await base44.asServiceRole.entities.Approval.updateMany(
      { id: approval.id, status: 'pending', ...(user.role !== 'admin' ? (approval.owner_user_id === user.id ? { owner_user_id: user.id } : { created_by_id: user.id }) : {}) },
      { $set: decisionFields }
    );
    if (saved?.updated !== 1) return Response.json({ error: 'Approval changed. Reload and try again.' }, { status: 409 });
    const updated = await base44.entities.Approval.get(approval.id);

    if (approval.task_id) {
      const task = linkedTask;
      if (task) {
        await base44.asServiceRole.entities.AITask.update(task.id, {
          status: decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'awaiting_approval'
        });
      }
    } else if (approval.mission_id) {
      const mission = linkedMission;
      if (mission) {
        const missionStatus = decision === 'approved' ? 'approved' : decision === 'rejected' ? 'cancelled' : 'awaiting_approval';
        await base44.asServiceRole.entities.Mission.update(mission.id, { status: missionStatus });
        if (mission.originating_opportunity_id) {
          await base44.entities.Opportunity.update(mission.originating_opportunity_id, {
            mission_status: decision === 'rejected' ? 'rejected' : 'proposed'
          }).catch(() => {});
        }
      }
    }

    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: approval.business_profile_id || '',
      mission_id: approval.mission_id || '',
      task_id: approval.task_id || '',
      approval_id: approval.id,
      actor: user.email || user.id,
      action: 'approval_decision',
      tool: 'decide_approval',
      input_summary: `${approval.title || approval.id}: ${decision}`,
      decision,
      result: decision
    });

    return Response.json({ ok: true, approval: updated, decision });
  } catch (error) {
    console.error('decideApproval error', error);
    return Response.json({ error: error?.message || 'Could not record approval decision.' }, { status: error?.status || 500 });
  }
}