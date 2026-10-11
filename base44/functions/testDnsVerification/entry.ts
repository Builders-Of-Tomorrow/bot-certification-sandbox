import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { generateDnsToken, matchDnsToken } from '../../shared/dnsVerification.js';

// TEST FUNCTION — mocked DNS verification. Uses the same shared token
// generation + matching logic as the production saveExternalAccountVerification
// function, but accepts a mock_txt_records array instead of doing a live
// DNS fetch. This proves the token-matching logic without needing a real
// DNS TXT record. Will be deleted after hardening verification.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const bpId = String(body.business_profile_id || '').trim();
    const domain = String(body.domain || '').trim();
    const mockTxtRecords: string[] = Array.isArray(body.mock_txt_records)
      ? body.mock_txt_records.map((r: any) => String(r))
      : [];

    if (!bpId || !domain) {
      return Response.json({ error: 'business_profile_id and domain are required' }, { status: 400 });
    }

    const token = generateDnsToken(bpId, domain);
    const found = matchDnsToken(mockTxtRecords, token);
    const status = found ? 'verified' : 'pending';

    return Response.json({
      token,
      status,
      found,
      mock_txt_records: mockTxtRecords,
      business_profile_id: bpId,
      domain,
    });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}