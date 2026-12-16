import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { generateDnsToken, isValidDnsToken, matchDnsToken } from '../../shared/dnsVerification.js';

// TEST FUNCTION — mocked DNS verification. Uses the same shared token
// generation + matching logic as the production saveExternalAccountVerification
// function, but accepts a mock_txt_records array instead of doing a live
// DNS fetch. This proves the token-matching logic without needing a real
// DNS TXT record. Will be deleted after hardening verification.
//
// The harness can be driven to prove the three security properties:
//   1. Issued tokens are random: two calls for the same workspace + domain
//      return different tokens (no public input can predict a token).
//   2. An exact TXT match is accepted.
//   3. A record that only CONTAINS the token as a substring is rejected.
// Pass `token` to check a previously issued token against the mock records;
// omit it and the freshly issued token is used.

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

    // Always issue a fresh random token so callers can observe that it is not
    // derived from the workspace id or domain.
    const issuedToken = generateDnsToken();
    const suppliedToken = String(body.token || '').trim();
    const expectedToken = suppliedToken || issuedToken;

    const found = matchDnsToken(mockTxtRecords, expectedToken);

    return Response.json({
      token: issuedToken,
      expected_token: expectedToken,
      token_is_valid_format: isValidDnsToken(issuedToken),
      status: found ? 'verified' : 'pending',
      found,
      mock_txt_records: mockTxtRecords,
      business_profile_id: bpId,
      domain,
    });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}