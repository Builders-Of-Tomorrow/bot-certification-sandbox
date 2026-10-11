import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

const statuses = new Set(['not_needed', 'needed', 'waiting_for_authorization', 'connected', 'verification_failed', 'verified']);
const editable = ['service_name', 'purpose', 'required_for_outcome', 'authorizer', 'status', 'linked_task_id', 'verification_method', 'verification_result', 'responsible_owner', 'next_action', 'notes'];
const pick = (input) => Object.fromEntries(editable.filter(k => Object.prototype.hasOwnProperty.call(input || {}, k)).map(k => [k, input[k]]));
const forbidden = /(?:password|passcode|secret|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|private[_ -]?key)\s*[:=]/i;

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot manage client launch connections.' }, { status: 403 });
    const { action, business_profile_id, launch_id, connection_id, fields } = await req.json();
    if (!business_profile_id || !launch_id) return Response.json({ error: 'Workspace and launch are required' }, { status: 400 });
    let profile;
    try { profile = await base44.entities.BusinessProfile.get(business_profile_id); } catch (_e) { /* denied */ }
    if (!profile) return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });
    let launch;
    try { launch = await base44.asServiceRole.entities.ClientLaunch.get(launch_id); } catch (_e) { /* missing */ }
    if (!launch || launch.business_profile_id !== business_profile_id) return Response.json({ error: 'Launch does not belong to this workspace' }, { status: 403 });

    let existing = null;
    if (action !== 'create') {
      try { existing = await base44.asServiceRole.entities.LaunchConnection.get(connection_id); } catch (_e) { /* missing */ }
      if (!existing || existing.launch_id !== launch_id || existing.business_profile_id !== business_profile_id) {
        return Response.json({ error: 'Connection does not belong to this launch' }, { status: 403 });
      }
    }
    if (action === 'delete') {
      await base44.asServiceRole.entities.LaunchConnection.delete(existing.id);
      return Response.json({ deleted: true });
    }
    if (action !== 'create' && action !== 'update') return Response.json({ error: 'Invalid action' }, { status: 400 });

    const details = pick(fields);
    const merged = { ...(existing || {}), ...details };
    if (!String(merged.service_name || '').trim() || !statuses.has(merged.status)) {
      return Response.json({ error: 'Service name and valid status are required' }, { status: 400 });
    }
    if (merged.status === 'waiting_for_authorization' && !String(merged.authorizer || '').trim()) {
      return Response.json({ error: 'Name the person who must authorize access' }, { status: 400 });
    }
    if (Object.values(details).some(v => typeof v === 'string' && forbidden.test(v))) {
      return Response.json({ error: 'Do not enter credentials in this tracker' }, { status: 400 });
    }
    if (merged.linked_task_id) {
      let task;
      try { task = await base44.asServiceRole.entities.LaunchTask.get(merged.linked_task_id); } catch (_e) { /* missing */ }
      if (!task || task.launch_id !== launch_id || task.business_profile_id !== business_profile_id) {
        return Response.json({ error: 'Linked task must belong to this launch' }, { status: 403 });
      }
    }
    // This tracker records human checks. It cannot certify an OAuth connection
    // automatically. A Verified status requires a concrete method and result.
    if (merged.status === 'verified' &&
        (!String(merged.verification_method || '').trim() || !String(merged.verification_result || '').trim())) {
      return Response.json({ error: 'Verification method and observed result are required' }, { status: 400 });
    }
    const now = new Date().toISOString();
    if (details.status === 'connected' && existing?.status !== 'connected') details.connected_at = now;
    if (details.status === 'verified') {
      details.verified_at = now;
      details.verified_by = user.full_name || user.email || user.id;
      details.last_checked_at = now;
    } else if (details.status === 'verification_failed') {
      details.last_checked_at = now;
      details.verified_at = null;
      details.verified_by = null;
    } else if (details.status && details.status !== 'verified') {
      details.verified_at = null;
      details.verified_by = null;
    }
    if (action === 'create') {
      const created = await base44.asServiceRole.entities.LaunchConnection.create({
        ...details, launch_id, business_profile_id,
        owner_user_id: profile.created_by_id || user.id,
        status: details.status || 'needed'
      });
      return Response.json(created);
    }
    return Response.json(await base44.asServiceRole.entities.LaunchConnection.update(existing.id, details));
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
