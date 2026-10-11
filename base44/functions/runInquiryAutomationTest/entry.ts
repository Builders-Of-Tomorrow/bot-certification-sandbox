import { createClientFromRequest } from 'npm:@base44/sdk@0.8.51';
import { runInquiryAutomationTest } from '../../shared/inquiryAutomationTest.js';
export default async function(req) {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  try {
    const body = await req.json();
    const result = await runInquiryAutomationTest(createClientFromRequest(req), body);
    return Response.json(result.body, { status: result.status });
  } catch {
    return Response.json({ error: 'Test could not finish. Refresh history before running another test.' }, { status: 503 });
  }
}
