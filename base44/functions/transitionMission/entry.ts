import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { readOwned, assertMissionApproval, writeAudit } from '../../shared/fieldSecurity.js';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'user'].includes(user.role)) return Response.json({ error: 'Only business owners or admins may manage missions.' }, { status: 403 });
    const body = await req.json();
    // This endpoint serves the existing Pause/Resume controls only.
    if (!['cancelled', 'approved'].includes(body.status)) return Response.json({ error: 'Only cancel or resume is supported.' }, { status: 400 });
    const mission = await readOwned(base44, user, 'Mission', body.mission_id);
    if (body.status === 'approved') {
      if (mission.status !== 'cancelled') return Response.json({ error: 'Only cancelled missions can be resumed.' }, { status: 409 });
      await assertMissionApproval(base44, user, mission);
    } else if (['completed', 'partially_successful', 'failed', 'rolled_back'].includes(mission.status)) {
      return Response.json({ error: 'This mission is already terminal.' }, { status: 409 });
    }
    const result = await base44.asServiceRole.entities.Mission.updateMany(
      { id: mission.id, status: mission.status, ...(user.role !== 'admin' ? (mission.owner_user_id === user.id ? { owner_user_id: user.id } : { created_by_id: user.id }) : {}) },
      { $set: { status: body.status } }
    );
    if (result?.updated !== 1) return Response.json({ error: 'Mission changed. Reload and try again.' }, { status: 409 });
    await writeAudit(base44, user, { action: 'mission_status_changed', business_profile_id: mission.business_profile_id || '', mission_id: mission.id, tool: 'transition_mission', result: body.status });
    return Response.json({ ok: true, mission: await base44.entities.Mission.get(mission.id) });
  } catch (error) {
    return Response.json({ error: error.message || 'Mission transition failed.' }, { status: error.status || 500 });
  }
}
