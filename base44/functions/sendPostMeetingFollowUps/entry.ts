import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { resolveExecutionMode, isShadow } from '../../shared/executionMode.js';
import { evaluateShadowGuardrails } from '../../shared/shadowGuardrails.js';

// UTF-8 -> base64 (for RFC 2047 header encoding and base64 body)
const b64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
// base64url (no padding) — what Gmail's messages.send expects for `raw`
const b64url = (str) => b64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const encHeader = (str) => `=?UTF-8?B?${b64(str)}?=`;
const norm = (s) => (s || '').trim().toLowerCase();

// Clone-only certification quarantine. Request fields cannot enable external writes.
const QUARANTINE_EXTERNAL_WRITES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_WRITES) {
    return Response.json({ error: "External actions are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_ACTION_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);

    // Allow workflow/service context (no user) and admins; block non-admin direct calls.
    let user = null;
    try { user = await base44.auth.me(); } catch {}
    if (user && user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    // FAIL CLOSED: invalid mode throws. Missing mode defaults to 'live' for the
    // existing workflow trigger (which does not pass execution_mode).
    const mode = resolveExecutionMode(body, 'live');

    // Window: meetings that ended in the last 10 minutes (workflow runs every 5 min; overlap is deduped).
    const now = new Date();
    const windowStart = new Date(now.getTime() - 10 * 60 * 1000);
    const iso = (d) => d.toISOString();

    // 1) Fetch recently-ended events from the shared Google Calendar (read-only).
    //    This read is needed in BOTH modes to identify the recipients.
    const cal = await base44.asServiceRole.connectors.getConnection('googlecalendar');
    const calUrl = `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(iso(windowStart))}&timeMax=${encodeURIComponent(iso(now))}&maxResults=50`;
    const calRes = await fetch(calUrl, { headers: { Authorization: `Bearer ${cal.accessToken}` } });
    const calData = await calRes.json();
    if (!calRes.ok) return Response.json({ error: calData?.error?.message || 'Calendar fetch failed' }, { status: 502 });

    const ended = (calData.items || [])
      .filter((e) => e.status !== 'cancelled' && e.end?.dateTime)
      .filter((e) => {
        const end = new Date(e.end.dateTime);
        return end <= now && end >= windowStart;
      });

    if (!ended.length) return Response.json({ processed: 0, sent: 0, reason: 'no_recently_ended_events' });

    // 2) Resolve the connected account's email.
    //    In SHADOW mode we use the googlecalendar connector's `email` scope
    //    (already obtained above) — we NEVER touch the gmail connector.
    //    In LIVE mode the original behavior is preserved (gmail connector userinfo).
    let senderEmail = '';
    let senderName = user?.full_name || 'BOT';

    if (isShadow(mode)) {
      const profRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${cal.accessToken}` } });
      const profData = await profRes.json();
      if (!profRes.ok || !profData.email) return Response.json({ error: profData?.error?.message || 'Could not resolve sender address' }, { status: 502 });
      senderEmail = profData.email;
    } else {
      const gmail = await base44.asServiceRole.connectors.getConnection('gmail');
      const profRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${gmail.accessToken}` } });
      const profData = await profRes.json();
      if (!profRes.ok || !profData.email) return Response.json({ error: profData?.error?.message || 'Could not resolve Gmail sender address' }, { status: 502 });
      senderEmail = profData.email;
    }

    // 3) Load the builder's leads to match prospects (by attendee email or
    // "Follow-up call: <business>" title). Client-scope guard: only process
    // leads that carry a business_profile_id — unscoped leads are skipped to
    // prevent cross-client automation. Leads are grouped by business_profile_id
    // so each client's prospects are matched in isolation.
    const allLeads = await base44.asServiceRole.entities.Lead.list('-updated_date', 500);
    const leads = (allLeads || []).filter((l) => l.business_profile_id);
    const leadsByClient = new Map();
    for (const l of leads) {
      const key = l.business_profile_id;
      if (!leadsByClient.has(key)) leadsByClient.set(key, []);
      leadsByClient.get(key).push(l);
    }

    let processed = 0;
    let sent = 0;
    const shadowActions = [];

    for (const event of ended) {
      processed++;
      const eventId = event.id;

      // Dedup: skip if this event was already processed (works for both modes).
      const prior = await base44.asServiceRole.entities.CalendarFollowUp.filter({ event_id: eventId }, '-created_date', 1);
      if (prior && prior.length) continue;

      const attendeeEmails = (event.attendees || [])
        .filter((a) => !a.self && a.email)
        .map((a) => a.email.toLowerCase());
      const titleMatch = (event.summary || '').match(/^Follow-up call:\s*(.+)$/i);
      const titleBusiness = titleMatch ? titleMatch[1].trim() : '';

      // Match the prospect within each client's lead group in isolation — a
      // lead from client A must never match a calendar event for client B.
      let lead = null;
      for (const [, clientLeads] of leadsByClient) {
        if (attendeeEmails.length) lead = clientLeads.find((l) => l.email && attendeeEmails.includes(norm(l.email)));
        if (!lead && titleBusiness) lead = clientLeads.find((l) => norm(l.business_name) === norm(titleBusiness));
        if (lead) break;
      }

      if (!lead || !lead.email) {
        await base44.asServiceRole.entities.CalendarFollowUp.create({
          event_id: eventId,
          event_summary: event.summary || '',
          event_end: event.end.dateTime,
          status: isShadow(mode) ? 'shadow' : 'skipped',
          error: lead ? 'no_email_on_lead' : 'no_matching_lead'
        });
        continue;
      }

      const contactName = lead.contact_name || '';
      const businessName = lead.business_name || titleBusiness || event.summary || '';
      const subject = `Following up on our call${businessName ? ` — ${businessName}` : ''}`;
      const body = [
        contactName ? `Hi ${contactName},` : 'Hi,',
        '',
        `Thanks for taking the time to meet with me today. I appreciated our conversation${businessName ? ` about ${businessName}` : ''}.`,
        '',
        "As discussed, I'll follow up with the next steps shortly. In the meantime, feel free to reply with any questions or anything you'd like me to prepare for you.",
        '',
        'Looking forward to continuing the conversation.',
        '',
        'Best regards,',
        senderName
      ].join('\n');

      // ── SHADOW MODE ── generate proposed email, evaluate guardrails,
      //    record ShadowAction + AuditLog. NO Gmail send, NO gmail connector.
      if (isShadow(mode)) {
        const guardrailResult = await evaluateShadowGuardrails(base44, {
          user,
          business_profile_id: lead.business_profile_id,
          capability: 'lead_follow_up',
          channel: 'email',
          proposed_action: `Send post-meeting follow-up email to ${lead.email}`,
          estimated_cost: 0,
          risk_score: 20,
          mission: null,
        });

        const shadow = await base44.asServiceRole.entities.ShadowAction.create({
          business_profile_id: lead.business_profile_id,
          owner_user_id: lead.owner_user_id || user?.id || '',
          mission_id: '',
          task_id: '',
          agent: 'sales',
          capability: 'lead_follow_up',
          execution_mode: 'shadow',
          channel: 'email',
          proposed_action: 'Send post-meeting follow-up email',
          target: lead.email,
          proposed_payload: {
            to: lead.email,
            from: senderEmail,
            subject,
            body,
            contact_name: contactName,
            business_name: businessName,
            lead_id: lead.id,
            event_id: eventId,
            event_summary: event.summary || '',
          },
          expected_outcome: 'Prospect receives a follow-up email after the meeting',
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
        shadowActions.push(shadow);

        await base44.asServiceRole.entities.CalendarFollowUp.create({
          event_id: eventId,
          event_summary: event.summary || '',
          event_end: event.end.dateTime,
          lead_id: lead.id,
          prospect_email: lead.email,
          prospect_name: contactName,
          business_name: businessName,
          subject,
          status: 'shadow',
        });

        await base44.asServiceRole.entities.AuditLog.create({
          business_profile_id: lead.business_profile_id,
          actor: user?.email || user?.id || 'workflow',
          action: 'shadow_followup_generated',
          tool: 'send_post_meeting_followups',
          input_summary: `event ${eventId} → lead ${lead.id}`,
          decision: 'shadow',
          result: guardrailResult.would_allow ? 'would_allow' : 'would_block',
          external_id: shadow.id,
        }).catch(() => {});
        continue;
      }

      // ── LIVE MODE ── existing behavior: build RFC 2822 message and send via Gmail.
      const gmail = await base44.asServiceRole.connectors.getConnection('gmail');
      const fromField = `${encHeader(senderName)} <${senderEmail}>`;
      const toField = `${contactName ? encHeader(contactName) + ' ' : ''}<${lead.email}>`;
      const raw = [
        `From: ${fromField}`,
        `To: ${toField}`,
        `Subject: ${encHeader(subject)}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        b64(body)
      ].join('\r\n');

      try {
        const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
          method: 'POST',
          headers: { Authorization: `Bearer ${gmail.accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ raw: b64url(raw) })
        });
        const sendData = await sendRes.json();
        if (!sendRes.ok) throw new Error(sendData?.error?.message || 'Gmail send failed');

        await base44.asServiceRole.entities.CalendarFollowUp.create({
          event_id: eventId,
          event_summary: event.summary || '',
          event_end: event.end.dateTime,
          lead_id: lead.id,
          prospect_email: lead.email,
          prospect_name: contactName,
          business_name: businessName,
          subject,
          status: 'sent'
        });
        sent++;
      } catch (err) {
        await base44.asServiceRole.entities.CalendarFollowUp.create({
          event_id: eventId,
          event_summary: event.summary || '',
          event_end: event.end.dateTime,
          lead_id: lead.id,
          prospect_email: lead.email,
          prospect_name: contactName,
          business_name: businessName,
          subject,
          status: 'failed',
          error: (err.message || 'send_failed').slice(0, 500)
        });
      }
    }

    if (isShadow(mode)) {
      return Response.json({ processed, shadow_actions: shadowActions, execution_mode: 'shadow' });
    }
    return Response.json({ processed, sent });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error?.status || 500 });
  }
}