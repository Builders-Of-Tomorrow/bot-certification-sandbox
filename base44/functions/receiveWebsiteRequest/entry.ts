import { secrets } from 'base44:runtime';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.51';
import { receiveRequest } from '../../shared/websiteRequest.js';
export default async function(req) {
  try {
    const intakeKey = secrets.get('BOT_WEBSITE_INTAKE_KEY');
    if (!intakeKey || intakeKey.length < 32) return Response.json({ error: 'Request intake is unavailable.' }, { status: 503 });
    if (req.headers.get('X-BOT-Intake-Key') !== intakeKey) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (req.headers.get('X-Data-Env') !== 'dev') {
      return Response.json({ error: 'Certification intake unavailable.' }, { status: 503 });
    }
    const client = createClientFromRequest(req);
    const records = client.asServiceRole.entities.WebsiteRequest;
    const submissionId = 'BOT-CERT-ROUTING-20261117-01';
    const markers = await records.filter({ submission_id: submissionId }, '-created_date', 2);
    if (!Array.isArray(markers) || markers.length !== 1 ||
        markers[0]?.id !== '6afbfebf90aafda8cd635d92' || markers[0]?.submission_id !== submissionId) {
      return Response.json({ error: 'Certification intake unavailable.' }, { status: 503 });
    }
    return await receiveRequest(req, records);
  } catch {
    return Response.json({ error: 'We could not save your request. Please try again.' }, { status: 503 });
  }
}
