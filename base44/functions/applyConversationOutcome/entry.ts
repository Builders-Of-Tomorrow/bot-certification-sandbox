import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { assertRecordClientScope } from '../../shared/clientScope.js';

// Pipeline stage ordering — used to ensure a successful commitment only ever 
// ADVANCES a lead, never regresses it, and never touches a terminal lead.
const STATUS_ORDER: Record<string, number> = {
  new_lead: 0, qualified: 1, ready_to_call: 2, contacted: 3,
  follow_up: 4, discovery: 5, proposal: 6, negotiation: 7, won: 8, lost: 9,
};
const STAGE_ORDER: Record<string, number> = {
  new: 0, research_needed: 1, ready_to_contact: 2, contacted: 3,
  discovery: 4, demo_scheduled: 5, demo_completed: 6, proposal: 7,
  won: 8, lost: 9, nurture: 10,
};
const TERMINAL_STATUS = new Set(['won', 'lost']);

// Maps the recorded commitment type to the pipeline stage a successful
// commitment should advance the lead to.
const TARGETS: Record<string, { status: string; lead_stage: string }> = {
  demo: { status: 'discovery', lead_stage: 'demo_scheduled' },
  proposal: { status: 'proposal', lead_stage: 'proposal' },
  deal: { status: 'won', lead_stage: 'won' },
  next_call: { status: 'follow_up', lead_stage: 'contacted' },
  general: { status: 'follow_up', lead_stage: 'contacted' },
};

// Invoked by the "Conversation Outcome Pipeline Update" workflow whenever a
// Conversation is recorded with outcome "successful_commitment". Advances the
// linked lead's pipeline stage automatically. Runs as the service role so it
// can act on the server-side trigger; direct non-admin calls are blocked.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);

    // A missing user is not proof of a trusted workflow invocation.
    // These clone workflows remain inactive; only authenticated admins may call them.
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { conversation_id } = body || {};
    if (!conversation_id) {
      return Response.json({ ok: false, reason: 'missing_conversation_id' }, { status: 400 });
    }

    const conversation = await base44.asServiceRole.entities.Conversation.get(conversation_id);
    if (!conversation) {
      return Response.json({ ok: false, reason: 'conversation_not_found' }, { status: 404 });
    }

    // Only successful commitments drive a pipeline update.
    if (conversation.outcome !== 'successful_commitment') {
      return Response.json({ ok: true, updated: false, reason: 'not_successful_commitment' });
    }
    if (!conversation.lead_id) {
      return Response.json({ ok: true, updated: false, reason: 'no_linked_lead' });
    }

    const lead = await base44.asServiceRole.entities.Lead.get(conversation.lead_id);
    if (!lead) {
      return Response.json({ ok: true, updated: false, reason: 'lead_not_found' });
    }

    // Client-scope guard: the conversation and its linked lead must belong to
    // the same client workspace. This prevents a cross-client automation from
    // advancing another client's lead.
    const clientId = conversation.business_profile_id || lead.business_profile_id;
    if (!clientId) {
      return Response.json({ ok: false, reason: 'missing_client_scope' }, { status: 400 });
    }
    try {
      assertRecordClientScope(conversation, clientId, 'Conversation');
      assertRecordClientScope(lead, clientId, 'Lead');
    } catch (scopeErr) {
      return Response.json({ ok: false, reason: scopeErr.message }, { status: scopeErr.status || 403 });
    }

    // Never move a lead that's already won or lost.
    if (TERMINAL_STATUS.has(lead.status)) {
      return Response.json({ ok: true, updated: false, reason: 'lead_is_terminal', status: lead.status });
    }

    const target = TARGETS[conversation.commitment_type] || TARGETS.general;
    const currentStatusOrder = STATUS_ORDER[lead.status] ?? 0;
    const targetStatusOrder = STATUS_ORDER[target.status] ?? 0;

    // Only advance — never regress or no-op.
    if (targetStatusOrder <= currentStatusOrder) {
      return Response.json({
        ok: true,
        updated: false,
        reason: 'no_advance',
        current_status: lead.status,
        target_status: target.status,
      });
    }

    const update: any = { status: target.status };
    // Advance lead_stage too, but only if the target is further along.
    const currentStageOrder = STAGE_ORDER[lead.lead_stage] ?? 0;
    const targetStageOrder = STAGE_ORDER[target.lead_stage] ?? 0;
    if (targetStageOrder > currentStageOrder) {
      update.lead_stage = target.lead_stage;
    }

    await base44.asServiceRole.entities.Lead.update(lead.id, update);

    // Stamp the conversation so the timeline shows the pipeline was advanced.
    await base44.asServiceRole.entities.Conversation.update(conversation_id, {
      pipeline_updated: true,
      pipeline_stage_from: lead.status || '',
      pipeline_stage_to: target.status,
    });

    return Response.json({
      ok: true,
      updated: true,
      lead_id: lead.id,
      old_status: lead.status || '',
      new_status: target.status,
      new_lead_stage: update.lead_stage || null,
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Pipeline update failed.' }, { status: 500 });
  }
}