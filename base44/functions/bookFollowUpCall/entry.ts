import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { resolveExecutionMode, isShadow } from '../../shared/executionMode.js';
import { evaluateShadowGuardrails } from '../../shared/shadowGuardrails.js';

// Clone-only certification quarantine. Request fields cannot enable external writes.
const QUARANTINE_EXTERNAL_WRITES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_WRITES) {
    return Response.json({ error: "External actions are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_ACTION_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Sales Closers must not use the shared admin Google Calendar integration.
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers do not have access to calendar booking.' }, { status: 403 });

    const body = await req.json();
    // FAIL CLOSED: invalid mode throws. Missing mode defaults to 'live' for the
    // existing BookCallButton caller (which does not pass execution_mode).
    const mode = resolveExecutionMode(body, 'live');
    const { leadId, title, description, start, end, timeZone } = body || {};

    if (!start || !end) return Response.json({ error: 'Start and end time are required.' }, { status: 400 });
    if (!title || !String(title).trim()) return Response.json({ error: 'A title is required.' }, { status: 400 });

    // ── SHADOW MODE ── generate proposed booking, evaluate guardrails,
    //    record ShadowAction + AuditLog. NO Calendar create, NO connector token.
    if (isShadow(mode)) {
      // Load the lead to get business_profile_id for client scoping.
      let lead = null;
      if (leadId) {
        lead = await base44.entities.Lead.get(String(leadId)).catch(() => null);
      }
      const bpId = lead?.business_profile_id || '';

      const guardrailResult = await evaluateShadowGuardrails(base44, {
        user,
        business_profile_id: bpId,
        capability: 'lead_follow_up',
        channel: 'booking',
        proposed_action: `Book follow-up call: ${String(title).slice(0, 100)}`,
        estimated_cost: 0,
        risk_score: 20,
        mission: null,
      });

      const proposedPayload = {
        title: String(title).slice(0, 200),
        description: description ? String(description).slice(0, 4000) : '',
        start,
        end,
        timeZone: timeZone || 'America/Toronto',
        attendee: lead?.email || '',
        contact_name: lead?.contact_name || '',
        business_name: lead?.business_name || '',
        lead_id: leadId || '',
        conference: true,
      };

      const shadow = await base44.asServiceRole.entities.ShadowAction.create({
        business_profile_id: bpId,
        owner_user_id: user.id,
        mission_id: '',
        task_id: '',
        agent: 'sales',
        capability: 'lead_follow_up',
        execution_mode: 'shadow',
        channel: 'booking',
        proposed_action: 'Book follow-up call on Google Calendar',
        target: lead?.email || lead?.contact_name || '',
        proposed_payload: proposedPayload,
        expected_outcome: 'Follow-up call scheduled with prospect on Google Calendar',
        expected_business_value: 0,
        expected_cost: 0,
        calculated_risk: 20,
        guardrails_evaluated: guardrailResult.guardrails,
        would_allow: guardrailResult.would_allow,
        block_reasons: guardrailResult.block_reasons,
        approvals_required: guardrailResult.approvals_required,
        evaluation: { decision: 'pending' },
        is_sample: false,
      });

      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: bpId,
        actor: user.email || user.id,
        action: 'shadow_booking_generated',
        tool: 'book_follow_up_call',
        input_summary: `lead ${leadId || 'none'}: ${String(title).slice(0, 80)}`,
        decision: 'shadow',
        result: guardrailResult.would_allow ? 'would_allow' : 'would_block',
        external_id: shadow.id,
      }).catch(() => {});

      return Response.json({
        execution_mode: 'shadow',
        shadow_action_id: shadow.id,
        would_allow: guardrailResult.would_allow,
        block_reasons: guardrailResult.block_reasons,
        approvals_required: guardrailResult.approvals_required,
        // Explicitly null — NO event was created.
        eventId: null,
        htmlLink: null,
        meetLink: null,
      });
    }

    // ── LIVE MODE ── existing behavior: obtain connector and create event.
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googlecalendar');

    const eventBody = {
      summary: String(title).slice(0, 200),
      description: description ? String(description).slice(0, 4000) : '',
      start: { dateTime: start, timeZone: timeZone || 'America/Toronto' },
      end: { dateTime: end, timeZone: timeZone || 'America/Toronto' },
      conferenceData: {
        createRequest: {
          requestId: `bot-${leadId || 'lead'}-${Date.now()}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' }
        }
      },
      reminders: { useDefault: true }
    };

    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=none',
      {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(eventBody)
      }
    );

    const data = await res.json();
    if (!res.ok) return Response.json({ error: data?.error?.message || 'Google Calendar request failed.' }, { status: 502 });

    const meetLink = (data.conferenceData?.entryPoints || []).find((p) => p.entryPointType === 'video')?.uri || null;
    return Response.json({ eventId: data.id, htmlLink: data.htmlLink, meetLink });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error?.status || 500 });
  }
}