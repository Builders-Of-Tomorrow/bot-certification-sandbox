import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { prepareSalesV2LeadSave } from '../../shared/salesV2PipelineAdapter.js';

function statusFor(code: string) {
  if (['UNAUTHORIZED'].includes(code)) return 401;
  if (['WORKSPACE_FORBIDDEN', 'OWNERSHIP_CHANGED'].includes(code)) return 403;
  if (['STALE_LEAD'].includes(code)) return 409;
  return 400;
}

export default async function(req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'sales_closer'].includes(user.role)) return Response.json({ error: 'Unsupported role.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const leadId = String(body.lead_id || '').trim();
    if (!leadId) return Response.json({ error: 'lead_id is required.' }, { status: 400 });

    const lead = await base44.entities.SalesV2Lead.get(leadId).catch(() => null);
    if (!lead) return Response.json({ error: 'Lead not found or not authorized.' }, { status: 404 });

    const conversations = await base44.asServiceRole.entities.SalesV2Conversation.filter({ lead_id: leadId }, '-occurred_at', 200);
    const command = prepareSalesV2LeadSave({
      lead,
      actor: { id: user.id, role: user.role, full_name: user.full_name || user.email || user.id },
      expectedUpdatedDate: String(body.expected_updated_date || ''),
      fields: body.fields || {},
      conversations: conversations || [],
      dealConfirmationReference: body.deal_confirmation_reference || '',
      reason: body.reason || '',
      now: new Date(),
    });

    if (command.unchanged) return Response.json({ ok: true, lead, unchanged: true });
    const result = await base44.asServiceRole.entities.SalesV2Lead.updateMany(command.query, command.update);
    if (!result || result.updated !== 1) {
      return Response.json({ error: 'Lead changed or was reassigned while saving. Reload and try again.', code: 'STALE_LEAD' }, { status: 409 });
    }
    const updated = await base44.entities.SalesV2Lead.get(leadId).catch(() => null);
    if (!updated) return Response.json({ error: 'Lead not found after save.' }, { status: 404 });
    return Response.json({ ok: true, lead: updated });
  } catch (error: any) {
    const code = error?.code || 'SAVE_FAILED';
    return Response.json({ error: error?.message || 'Save failed.', code }, { status: statusFor(code) });
  }
}
