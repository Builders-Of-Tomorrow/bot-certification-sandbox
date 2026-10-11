import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

const OUTCOMES = new Set(['no_answer','voicemail','conversation_had','follow_up_scheduled','not_interested','successful_commitment']);
const CHANNELS = new Set(['phone','email','sms','video','in_person','other']);

export default async function(req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin','sales_closer'].includes(user.role)) return Response.json({ error: 'Unsupported role.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const leadId = String(body.lead_id || '').trim();
    const summary = String(body.summary || '').trim();
    const outcome = String(body.outcome || '');
    const channel = String(body.channel || 'phone');
    if (!leadId) return Response.json({ error: 'lead_id is required.' }, { status: 400 });
    if (!summary) return Response.json({ error: 'Conversation summary is required.' }, { status: 400 });
    if (!OUTCOMES.has(outcome)) return Response.json({ error: 'Invalid outcome.' }, { status: 400 });
    if (!CHANNELS.has(channel)) return Response.json({ error: 'Invalid channel.' }, { status: 400 });

    const lead = await base44.entities.SalesV2Lead.get(leadId).catch(() => null);
    if (!lead) return Response.json({ error: 'Lead not found or not authorized.' }, { status: 404 });
    const current = await base44.asServiceRole.entities.SalesV2Lead.get(leadId).catch(() => null);
    if (!current || (user.role !== 'admin' && current.owner_user_id !== user.id)) {
      return Response.json({ error: 'Lead was reassigned and is no longer available to you.' }, { status: 409 });
    }

    const occurredAt = new Date().toISOString();
    const conversation = await base44.asServiceRole.entities.SalesV2Conversation.create({
      lead_id: leadId,
      owner_user_id: current.owner_user_id,
      v2_key: crypto.randomUUID(),
      channel,
      outcome,
      person_spoken_with: String(body.person_spoken_with || '').slice(0, 200),
      summary: summary.slice(0, 2000),
      next_step: String(body.next_step || '').slice(0, 500),
      next_follow_up: body.next_follow_up || undefined,
      occurred_at: occurredAt,
    });

    const patch: Record<string, any> = {};
    if (body.next_follow_up) patch.next_follow_up = body.next_follow_up;
    if (body.next_step != null) patch.next_task = String(body.next_step || '').slice(0, 500);
    if (Object.keys(patch).length) {
      const result = await base44.asServiceRole.entities.SalesV2Lead.updateMany(
        { id: leadId, owner_user_id: current.owner_user_id, updated_date: current.updated_date },
        { $set: patch }
      );
      if (!result || result.updated !== 1) {
        await base44.asServiceRole.entities.SalesV2Conversation.delete(conversation.id).catch(() => {});
        return Response.json({ error: 'Lead changed while recording activity. Reload and try again.' }, { status: 409 });
      }
    }
    const updatedLead = await base44.entities.SalesV2Lead.get(leadId).catch(() => null);
    return Response.json({ ok: true, conversation, lead: updatedLead || current });
  } catch (error: any) {
    return Response.json({ error: error?.message || 'Could not record activity.' }, { status: 500 });
  }
}
