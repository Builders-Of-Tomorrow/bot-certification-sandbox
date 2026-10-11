import { createClientFromRequest } from 'npm:@base44/sdk@0.8.51';
import { validateCallTimes, ensureCalendarEvent } from '../../shared/callScheduling.js';
// Clone-only certification quarantine. Request fields cannot enable external writes.
const QUARANTINE_EXTERNAL_WRITES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_WRITES) {
    return Response.json({ error: "External actions are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_ACTION_BLOCKED" }, { status: 423 });
  }
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  const client = createClientFromRequest(req);
  let task;
  try {
    const user = await client.auth.me();
    if (user?.role !== 'admin') return Response.json({ error: 'Administrator access required.' }, { status: 403 });
    const body = await req.json();
    task = await client.entities.Task.get(String(body.task_id || ''));
    if (!task || !body.business_profile_id || task.business_profile_id !== body.business_profile_id) return Response.json({ error: 'Task does not belong to this workspace.' }, { status: 403 });
    const profile = await client.entities.BusinessProfile.get(task.business_profile_id);
    if (!profile || profile.automation_paused) return Response.json({ error: 'Workspace automation is paused or unavailable.' }, { status: 409 });
    if (!task.linked_lead_id) return Response.json({ error: 'Link a prospect before scheduling a call.' }, { status: 400 });
    const lead = await client.entities.Lead.get(task.linked_lead_id);
    if (!lead || lead.business_profile_id !== profile.id) return Response.json({ error: 'Prospect belongs to a different workspace.' }, { status: 403 });
    const connection = await client.asServiceRole.connectors.getConnection('googlecalendar');
    if (!connection?.accessToken) return Response.json({ error: 'Connect Google Calendar first.' }, { status: 409 });
    if (!task.calendar_event_id) {
      const times = validateCallTimes(body.start || task.calendar_start, body.end || task.calendar_end);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bot-call:6aa32056f1351f25c4de0d2b:' + profile.id + ':' + task.id));
      const eventId = 'bot' + Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
      const lock = await client.asServiceRole.entities.Task.updateMany({ id: task.id, business_profile_id: profile.id, updated_date: task.updated_date }, {
        calendar_event_id: eventId, calendar_start: times.start, calendar_end: times.end, calendar_sync_status: 'pending', calendar_error: ''
      });
      if (lock?.updated !== 1) return Response.json({ error: 'Task changed. Refresh and retry this task.' }, { status: 409 });
      task = await client.entities.Task.get(task.id);
    }
    const event = {
      id: task.calendar_event_id,
      summary: (task.is_sample ? '[BOT TEST] ' : '') + 'Call: ' + String(lead.business_name || lead.contact_name || 'Prospect').slice(0, 160),
      description: 'BOT call task: ' + task.id + '\nProspect: ' + lead.id + '\n' + String(task.description || '').slice(0, 1500),
      start: { dateTime: task.calendar_start }, end: { dateTime: task.calendar_end },
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] },
      extendedProperties: { private: { bot_task_id: task.id, bot_workspace_id: profile.id } }
    };
    const saved = await ensureCalendarEvent(fetch, connection.accessToken, event);
    const updated = await client.entities.Task.update(task.id, {
      calendar_event_url: saved.htmlLink || '', calendar_sync_status: 'synced', calendar_error: '',
      calendar_start: saved.start?.dateTime || task.calendar_start, calendar_end: saved.end?.dateTime || task.calendar_end,
      due_date: (saved.start?.dateTime || task.calendar_start).slice(0, 10)
    });
    return Response.json({ ok: true, task: updated });
  } catch (error) {
    const message = error?.message || 'Call scheduling could not finish. Retry the same task.';
    if (task?.calendar_event_id) await client.entities.Task.update(task.id, { calendar_sync_status: 'needs_review', calendar_error: message }).catch(() => {});
    return Response.json({ error: message }, { status: 503 });
  }
}
