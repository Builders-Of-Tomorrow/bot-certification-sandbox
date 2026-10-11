// Server-only authorization helpers for the named client-owned records.
// Always authenticate and read through the caller before elevating a write.
export function securityError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function assertOwner(user, record, entity) {
  if (!user?.id) throw securityError(401, 'Unauthorized');
  if (!record) throw securityError(404, 'Record not found or not authorized.');
  if (user.role === 'admin') return record;
  const own = entity === 'Lead'
    ? ['user', 'sales_closer'].includes(user.role) && record.owner_user_id === user.id
    : entity === 'TrustProfile' || entity === 'ShadowAction' || entity === 'Mission' || entity === 'Approval' || entity === 'AITask' || entity === 'ProofEntry' || entity === 'BusinessMemory'
      ? record.owner_user_id === user.id || record.created_by_id === user.id
      : record.created_by_id === user.id;
  if (!own) throw securityError(403, 'Record not owned by the caller.');
  return record;
}

export async function readOwned(base44, user, entity, id) {
  const allowed = ['TrustProfile', 'Mission', 'AITask', 'Approval', 'ProofEntry', 'ProofLedger', 'Lead', 'BusinessProfile'];
  if (!allowed.includes(entity) || !id) throw securityError(400, 'A valid record is required.');
  const record = await base44.entities[entity].get(String(id)).catch(() => null);
  return assertOwner(user, record, entity);
}

export function assertSameWorkspace(left, right) {
  if (!left?.business_profile_id || left.business_profile_id !== right?.business_profile_id) {
    throw securityError(403, 'Records belong to different business workspaces.');
  }
}

export async function assertMissionApproval(base44, user, mission) {
  assertOwner(user, mission, 'Mission');
  if (!mission.business_profile_id) throw securityError(409, 'Mission has no business workspace.');
  await readOwned(base44, user, 'BusinessProfile', mission.business_profile_id);
  // Approval requirements are server-controlled. Task approvals cannot stand
  // in for the separate mission approval; reject stale/modified decisions.
  if (user.role !== 'admin' || mission.approval_required || String(mission.approval_requirements || '').trim()) {
    const approvals = await base44.entities.Approval.filter({ mission_id: mission.id, business_profile_id: mission.business_profile_id }, '-created_date', 100);
    const missionApprovals = (approvals || []).filter(a => !a.task_id);
    if (!missionApprovals.length || missionApprovals.some(a => a.status !== 'approved')) {
      throw securityError(403, 'This mission requires an approved mission approval before execution.');
    }
    for (const approval of missionApprovals) assertOwner(user, approval, 'Approval');
  }
}

export async function writeAudit(base44, user, fields) {
  if (!user?.id) throw securityError(401, 'Unauthorized');
  // Not an HTTP endpoint: only trusted backend code supplies action/evidence.
  return base44.asServiceRole.entities.AuditLog.create({ ...fields, actor: user.email || user.id });
}