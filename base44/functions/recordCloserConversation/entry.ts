import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

// Closer-facing conversation recording. Validates the caller owns the lead
// before linking a Conversation — a closer cannot attach conversations to
// another user's lead. Reuses the shared Conversation entity (single timeline;
// no duplicate contact_history entries). After recording, updates the lead's
// last_contacted and next_follow_up so the closer's workspace reflects the
// latest activity. Never auto-advances the pipeline stage or sends outreach.
const OUTCOMES = new Set(['no_answer', 'voicemail', 'conversation_had', 'successful_commitment', 'not_interested', 'follow_up_scheduled']);
const CHANNELS = new Set(['phone', 'email', 'in_person', 'video', 'sms', 'other']);
const COMMITMENTS = new Set(['demo', 'proposal', 'deal', 'next_call', 'general']);

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const leadId = String(body.lead_id || '').trim();
    if (!leadId) return Response.json({ error: 'lead_id is required.' }, { status: 400 });
    const outcome = String(body.outcome || '');
    if (!OUTCOMES.has(outcome)) return Response.json({ error: 'Invalid outcome.' }, { status: 400 });

    // RLS: closer loads only their own lead; admin can load any.
    const lead = await base44.entities.Lead.get(leadId).catch(() => null);
    if (!lead) return Response.json({ error: 'Lead not found or not authorized.' }, { status: 404 });

    const occurredAt = body.occurred_at || new Date().toISOString();

    // Re-check ownership immediately before writing. RLS protected the first
    // read above, but an admin could reassign the lead between that read and
    // this write. Service-role access lets us verify the current owner without
    // weakening the caller's permissions.
    const currentLead = await base44.asServiceRole.entities.Lead.get(leadId).catch(() => null);
    if (!currentLead || (user.role !== 'admin' && currentLead.owner_user_id !== user.id)) {
      return Response.json({ error: 'Lead was reassigned and is no longer available to you.' }, { status: 409 });
    }

    // Service-role create is safe here because ownership was explicitly
    // verified above. Conversation RLS blocks Sales Closers from direct
    // create/update/delete so all closer writes must pass through this guard.
    const conv = await base44.asServiceRole.entities.Conversation.create({
      lead_id: leadId,
      business_profile_id: currentLead.business_profile_id || undefined,
      owner_user_id: user.id,
      channel: CHANNELS.has(body.channel) ? body.channel : 'phone',
      direction: body.direction === 'inbound' ? 'inbound' : 'outbound',
      person_spoken_with: String(body.person_spoken_with || '').slice(0, 200),
      occurred_at: occurredAt,
      summary: String(body.summary || '').slice(0, 2000),
      outcome,
      commitment_type: COMMITMENTS.has(body.commitment_type) ? body.commitment_type : 'general',
      commitment_detail: String(body.commitment_detail || '').slice(0, 500),
      next_step: String(body.next_step || '').slice(0, 500),
      next_follow_up: body.next_follow_up || undefined,
      pipeline_updated: false,
    });

    // Reflect the contact on the lead without allowing a mid-save reassignment
    // to update a lead the closer no longer owns. If ownership changes after
    // the conversation is created, roll the conversation back so no orphaned
    // private record remains accessible to the former closer.
    const leadUpdate: Record<string, any> = { last_contacted: occurredAt };
    if (body.next_follow_up) leadUpdate.next_follow_up = body.next_follow_up;
    const filter = user.role === 'admin' ? { id: leadId } : { id: leadId, owner_user_id: user.id };
    await base44.asServiceRole.entities.Lead.updateMany(filter, { $set: leadUpdate });

    const updatedLead = await base44.asServiceRole.entities.Lead.get(leadId).catch(() => null);
    if (!updatedLead || (user.role !== 'admin' && updatedLead.owner_user_id !== user.id)) {
      try {
        await base44.asServiceRole.entities.Conversation.delete(conv.id);
      } catch (_rollbackError) {
        return Response.json({ error: 'Lead was reassigned and conversation rollback failed.' }, { status: 500 });
      }
      return Response.json({ error: 'Lead was reassigned before the conversation could be saved.' }, { status: 409 });
    }

    return Response.json({ ok: true, conversation: conv, lead: updatedLead });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Could not record conversation.' }, { status: 500 });
  }
}