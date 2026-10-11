import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { readOwned, writeAudit } from '../../shared/fieldSecurity.js';

// Client creation stays available without accepting policy or execution fields.
const EDITABLE = ['name', 'goal', 'description', 'business_kpi', 'baseline', 'target', 'deadline', 'expected_value', 'expected_cost', 'budget', 'success_condition', 'failure_condition'];
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'user'].includes(user.role)) return Response.json({ error: 'Only business owners or admins may create missions.' }, { status: 403 });
    const body = await req.json();
    const fields = body.fields || {};
    const profile = await readOwned(base44, user, 'BusinessProfile', body.business_profile_id);
    if (!String(fields.name || '').trim()) return Response.json({ error: 'Mission name is required.' }, { status: 400 });
    if (Object.keys(fields).some(key => !EDITABLE.includes(key))) return Response.json({ error: 'Mission creation contains protected or unsupported fields.' }, { status: 403 });
    const data = Object.fromEntries(EDITABLE.filter(key => fields[key] !== undefined).map(key => [key, fields[key]]));
    const mission = await base44.asServiceRole.entities.Mission.create({ ...data, business_profile_id: profile.id, owner_user_id: profile.created_by_id || user.id, status: 'awaiting_approval', approval_required: true, approval_requirements: 'Explicit mission approval required before execution.', execution_running: false, progress: 0, progress_percent: 0, actual_cost: 0, attributed_revenue: 0 });
    const approval = await base44.asServiceRole.entities.Approval.create({ business_profile_id: profile.id, owner_user_id: profile.created_by_id || user.id, mission_id: mission.id, mission: mission.id, title: `Approve mission: ${mission.name}`, proposed_action: String(mission.goal || mission.name), recommended_action: String(mission.goal || mission.name), estimated_cost: Number(mission.expected_cost || 0), max_cost: Number(mission.budget || mission.expected_cost || 0), estimated_value: Number(mission.expected_value || 0), risk_level: 'medium', status: 'pending' });
    await writeAudit(base44, user, { action: 'mission_created', business_profile_id: profile.id, mission_id: mission.id, approval_id: approval.id, tool: 'create_client_mission', result: 'awaiting_approval' });
    return Response.json({ ok: true, mission, approval });
  } catch (error) {
    return Response.json({ error: error.message || 'Mission creation failed.' }, { status: error.status || 500 });
  }
}
