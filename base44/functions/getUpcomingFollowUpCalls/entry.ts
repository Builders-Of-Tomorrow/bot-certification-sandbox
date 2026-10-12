import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // This connector belongs to the app administrator, not the active client.
    // Deny every non-admin before resolving credentials or contacting Google.
    if (user.role !== 'admin') return Response.json({ error: 'Only administrators can read the shared calendar.' }, { status: 403 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googlecalendar');

    const timeMin = new Date().toISOString();
    const url =
      'https://www.googleapis.com/calendar/v3/calendars/primary/events' +
      `?timeMin=${encodeURIComponent(timeMin)}&maxResults=10&singleEvents=true&orderBy=startTime`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const data = await res.json();
    if (!res.ok) {
      return Response.json({ error: data?.error?.message || 'Google Calendar request failed.' }, { status: 502 });
    }

    const events = (data.items || [])
      .filter((e) => e.status !== 'cancelled')
      .map((e) => {
        const start = e.start?.dateTime || e.start?.date || null;
        const end = e.end?.dateTime || e.end?.date || null;
        const meetLink = (e.conferenceData?.entryPoints || []).find((p) => p.entryPointType === 'video')?.uri || null;
        return {
          id: e.id,
          summary: e.summary || '(Untitled event)',
          start,
          end,
          htmlLink: e.htmlLink || null,
          meetLink,
          location: e.location || null,
        };
      });

    return Response.json({ events });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}