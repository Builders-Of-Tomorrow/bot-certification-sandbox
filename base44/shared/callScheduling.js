export function validateCallTimes(start, end, now = Date.now()) {
  const explicit = value => typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  const a = Date.parse(start), b = Date.parse(end);
  if (!explicit(start) || !explicit(end) || !Number.isFinite(a) || !Number.isFinite(b) || a <= now || b <= a || b - a > 4 * 3600000) {
    throw new Error('Choose a future call time and a duration of up to four hours.');
  }
  return { start: new Date(a).toISOString(), end: new Date(b).toISOString() };
}
export async function ensureCalendarEvent(fetcher, token, event) {
  const root = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  async function read() { return fetcher(root + '/' + event.id, { headers }); }
  let response = await read();
  if (response.status === 404) {
    response = await fetcher(root + '?sendUpdates=none', { method: 'POST', headers, body: JSON.stringify(event) });
    if (response.status === 409) response = await read();
  }
  if (!response.ok) throw new Error('Google Calendar did not confirm this event. Retry the same task.');
  const saved = await response.json();
  if (saved.status === 'cancelled' || saved.id !== event.id ||
      saved.extendedProperties?.private?.bot_task_id !== event.extendedProperties.private.bot_task_id ||
      saved.extendedProperties?.private?.bot_workspace_id !== event.extendedProperties.private.bot_workspace_id) {
    throw new Error('Calendar event is cancelled or does not match this BOT task. Review it in Calendar.');
  }
  return saved;
}
