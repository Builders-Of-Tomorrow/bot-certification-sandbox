import { createClientFromRequest } from 'npm:@base44/sdk@0.8.51';
import { receiveRequest } from '../../shared/websiteRequest.js';
export default async function(req) {
  try {
    const client = createClientFromRequest(req);
    return await receiveRequest(req, client.asServiceRole.entities.WebsiteRequest);
  } catch {
    return Response.json({ error: 'We could not save your request. Please try again.' }, { status: 503 });
  }
}
