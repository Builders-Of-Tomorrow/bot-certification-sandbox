import { createClientFromRequest } from 'npm:@base44/sdk@0.8.48';

function norm(v: unknown) {
  return String(v || '').trim().toLowerCase();
}

function addresses(value: string): string[] {
  return (value.match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map(norm);
}

function decodeBase64Url(input: string) {
  if (!input) return '';
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  try {
    const bin = atob(padded);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function flattenText(part: any): string {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) return decodeBase64Url(part.body.data);
  for (const child of part.parts || []) {
    const text = flattenText(child);
    if (text) return text;
  }
  if (part.body?.data) return decodeBase64Url(part.body.data);
  return '';
}

function header(headers: any[], name: string) {
  return String((headers || []).find(h => norm(h?.name) === norm(name))?.value || '');
}

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req: Request): Promise<Response> {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const profileId = String(body.business_profile_id || '');
    if (!profileId) return Response.json({ error: 'business_profile_id is required' }, { status: 400 });

    const profile = await base44.entities.BusinessProfile.get(profileId).catch(() => null);
    if (!profile) return Response.json({ error: 'Business profile not found or not authorized' }, { status: 404 });

    const gmail = await base44.asServiceRole.connectors.getConnection('gmail');
    if (!gmail?.accessToken) return Response.json({ error: 'Gmail connector is not connected' }, { status: 409 });

    const leads = await base44.entities.Lead.filter({ business_profile_id: profileId, is_sample: false }, '-updated_date', 500).catch(() => []);
    const byEmail = new Map<string, any>();
    for (const lead of leads || []) {
      const email = norm(lead.email);
      if (email) byEmail.set(email, lead);
    }
    if (!byEmail.size) return Response.json({ ok: true, scanned: 0, matched: 0, created: 0, reason: 'no_lead_emails' });

    const listUrl = 'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=' + encodeURIComponent('newer_than:14d') + '&maxResults=50';
    const listRes = await fetch(listUrl, { headers: { Authorization: `Bearer ${gmail.accessToken}` } });
    const listData = await listRes.json();
    if (!listRes.ok) return Response.json({ error: listData?.error?.message || 'Gmail read failed' }, { status: 502 });

    let matched = 0;
    let created = 0;
    let skipped = 0;

    for (const item of listData.messages || []) {
      const messageId = String(item.id || '');
      if (!messageId) continue;

      const prior = await base44.asServiceRole.entities.AuditLog.filter({
        business_profile_id: profileId,
        external_provider: 'gmail',
        external_id: messageId,
        action: 'gmail_message_ingested'
      }, '-created_date', 1).catch(() => []);
      if (prior?.length) {
        skipped++;
        continue;
      }

      const msgRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=full`, {
        headers: { Authorization: `Bearer ${gmail.accessToken}` }
      });
      const msg = await msgRes.json();
      if (!msgRes.ok) continue;

      const headers = msg.payload?.headers || [];
      const from = header(headers, 'From');
      const to = header(headers, 'To');
      const subject = header(headers, 'Subject') || '(No subject)';
      const dateHeader = header(headers, 'Date');
      const participants = new Set([...addresses(from), ...addresses(to)]);

      let lead: any = null;
      let matchedEmail = '';
      for (const [email, candidate] of byEmail.entries()) {
        if (participants.has(email)) {
          lead = candidate;
          matchedEmail = email;
          break;
        }
      }
      if (!lead) continue;
      matched++;

      const bodyText = flattenText(msg.payload).replace(/\s+/g, ' ').trim().slice(0, 5000);
      const snippet = String(msg.snippet || '').trim();
      const occurredAt = (() => {
        const d = new Date(dateHeader || Number(msg.internalDate || 0));
        return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
      })();
      const inbound = addresses(from).includes(matchedEmail);

      let aiInsights = '';
      let nextStep = '';
      try {
        const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: `Analyze this business email using only the provided text. Return a concise factual summary, any clear commitment/request, urgency (low/medium/high), and a recommended next step. Do not invent facts.\n\nSubject: ${subject}\nFrom: ${from}\nTo: ${to}\nBody: ${bodyText || snippet}`,
          response_json_schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              commitment_or_request: { type: 'string' },
              urgency: { type: 'string', enum: ['low','medium','high'] },
              next_step: { type: 'string' }
            },
            required: ['summary','commitment_or_request','urgency','next_step']
          },
          model: 'gemini_3_flash'
        });
        aiInsights = [result?.summary, result?.commitment_or_request ? `Request/commitment: ${result.commitment_or_request}` : '', result?.urgency ? `Urgency: ${result.urgency}` : ''].filter(Boolean).join(' | ').slice(0, 1800);
        nextStep = String(result?.next_step || '').slice(0, 800);
      } catch {}

      await base44.asServiceRole.entities.Conversation.create({
        lead_id: lead.id,
        business_profile_id: profileId,
        owner_user_id: user.id,
        channel: 'email',
        direction: inbound ? 'inbound' : 'outbound',
        person_spoken_with: lead.contact_name || matchedEmail,
        occurred_at: occurredAt,
        summary: `${subject}: ${snippet || bodyText.slice(0, 500)}`.slice(0, 2000),
        outcome: 'conversation_had',
        commitment_type: 'general',
        commitment_detail: '',
        next_step: nextStep,
        notes: '',
        transcript: '',
        ai_insights: aiInsights,
        pipeline_updated: false
      });

      if (aiInsights) {
        await base44.asServiceRole.entities.BusinessMemory.create({
          business_profile_id: profileId,
          owner_user_id: profile.created_by_id || '',
          insight: aiInsights.slice(0, 2000),
          category: 'customer',
          evidence: `Gmail — ${subject} — ${occurredAt}`.slice(0, 1000),
          confidence: 0.75,
          confidence_score: 75,
          date_discovered: occurredAt.slice(0, 10),
          data_source: 'gmail',
          observations: 1,
          business_impact: nextStep || 'Customer/prospect communication context',
          actively_used: true,
          disputed: false,
          is_sample: false
        });
      }

      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: profileId,
        actor: user.email || user.id,
        action: 'gmail_message_ingested',
        tool: 'gmail_brain_sync',
        input_summary: `Matched Gmail message to lead ${lead.business_name || lead.contact_name || lead.id}`,
        evidence: subject,
        external_provider: 'gmail',
        external_id: messageId,
        result: 'completed'
      });
      created++;
    }

    return Response.json({
      ok: true,
      scanned: (listData.messages || []).length,
      matched,
      created,
      skipped,
      advisory_only: true,
      gmail_actions_performed: false
    });
  } catch (error) {
    return Response.json({ error: (error as Error)?.message || 'Gmail brain sync failed' }, { status: 500 });
  }
}
