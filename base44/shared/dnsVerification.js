// Shared DNS verification logic — token generation + TXT record matching.
// Used by saveExternalAccountVerification (production) and testDnsVerification (test).
// Extracted so the token-matching logic can be tested with mocked DNS data
// without modifying the production function.

// Generate a deterministic DNS verification token per client + domain.
// The system issues this token — the client cannot supply it. It is derived
// from business_profile_id + domain, so a public TXT record from another
// domain (e.g. google.com) can never match.
export function generateDnsToken(businessProfileId, domain) {
  const input = `${businessProfileId}:${domain.toLowerCase()}:bot-dns-verify-v1`;
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h) + input.charCodeAt(i);
    h = h >>> 0;
  }
  return `bot-verify-${h.toString(36)}`;
}

// Check if any TXT record contains the expected token.
export function matchDnsToken(txtRecords, expectedToken) {
  if (!Array.isArray(txtRecords) || !expectedToken) return false;
  return txtRecords.some((txt) => String(txt).includes(expectedToken));
}