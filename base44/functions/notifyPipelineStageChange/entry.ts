import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { assertRecordClientScope } from '../../shared/clientScope.js';

// Human-readable labels for the Lead pipeline `status` field.
const STAGE_LABELS: Record<string, string> = {
  new_lead: 'New Lead',
  qualified: 'Qualified',
  ready_to_call: 'Ready to Call',
  contacted: 'Contacted',
  follow_up: 'Follow-Up',
  discovery: 'Discovery',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

const label = (s?: string) => (s ? STAGE_LABELS[s] || s : '—');

// Called by the "Pipeline Stage Alert" workflow whenever a Lead's `status`
// changes. Creates an in-app Notification addressed to the lead's owner so
// it shows up in the Notifications bell. Runs as the service role so it can
// write the notification even though the trigger fires server-side.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);

    // Allow the server-side workflow/service context (no user session) and
    // admins, but block direct calls from non-admin app users such as Sales
    // Closers. This mirrors the workflow-only protection used by
    // applyConversationOutcome.
    let user: any = null;
    try { user = await base44.auth.me(); } catch {}
    if (user && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { lead_id, business_name, old_stage, new_stage, owner_user_id } = body || {};

    if (!lead_id || !new_stage) {
      return Response.json({ ok: false, reason: 'missing_fields' }, { status: 400 });
    }
    // Defensive: the workflow condition already filters to real changes, but
    // never create a notification for a no-op update.
    if (old_stage === new_stage) {
      return Response.json({ ok: true, skipped: true, reason: 'no_change' });
    }

    // Client-scope guard: load the lead and verify it belongs to a client
    // workspace before creating the notification. This prevents a cross-client
    // automation from notifying another client's owner.
    const lead = await base44.asServiceRole.entities.Lead.get(lead_id).catch(() => null);
    if (!lead) {
      return Response.json({ ok: false, reason: 'lead_not_found' }, { status: 404 });
    }
    const clientId = lead.business_profile_id || '';
    if (!clientId) {
      return Response.json({ ok: false, reason: 'missing_client_scope' }, { status: 400 });
    }
    try {
      assertRecordClientScope(lead, clientId, 'Lead');
    } catch (scopeErr) {
      return Response.json({ ok: false, reason: scopeErr.message }, { status: scopeErr.status || 403 });
    }

    await base44.asServiceRole.entities.Notification.create({
      type: 'pipeline_stage',
      severity: 'info',
      title: `${business_name || 'Prospect'} moved to ${label(new_stage)}`,
      message: `Pipeline stage changed from ${label(old_stage)} to ${label(new_stage)}.`,
      lead_id,
      business_name: business_name || '',
      old_stage: old_stage || '',
      new_stage,
      owner_user_id: owner_user_id || '',
      read: false,
      resolved: false,
    });

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Could not create notification.' }, { status: 500 });
  }
}