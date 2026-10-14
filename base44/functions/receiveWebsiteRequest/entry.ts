import { secrets } from 'base44:runtime';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.51';
import { receiveRequest } from '../../shared/websiteRequest.js';
export default async function(req) {
  try {
    const intakeKey = secrets.get('BOT_WEBSITE_INTAKE_KEY');
    if (!intakeKey || intakeKey.length < 32) return Response.json({ error: 'Request intake is unavailable.' }, { status: 503 });
    if (req.headers.get('X-BOT-Intake-Key') !== intakeKey) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const client = createClientFromRequest(req);
    return await receiveRequest(req, client.asServiceRole.entities.WebsiteRequest);
  } catch {
    return Response.json({ error: 'We could not save your request. Please try again.' }, { status: 503 });
  }
}
