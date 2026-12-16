// Shared DNS verification logic — system-issued token + exact TXT record matching.
// Used by saveExternalAccountVerification (production) and testDnsVerification (test).
//
// SECURITY CONTRACT
// - The token is generated server-side from a cryptographically secure random
//   source. It is NEVER derived from business_profile_id, the domain, or any
//   other public input, so knowing a workspace id and a domain does not let
//   anyone predict or recompute a valid token.
// - The token is persisted on the ExternalAccountVerification record (evidence)
//   when it is issued, and that stored token is reused for every later check of
//   the same workspace + account. It rotates only on an explicit request.
// - Matching is EXACT. A TXT record that merely contains the token as a
//   substring is not proof of control.

const TOKEN_PREFIX = 'bot-verify-';
const TOKEN_BYTES = 16; // 128 bits of entropy
const TOKEN_PATTERN = /^bot-verify-[0-9a-f]{32}$/;

// Issue a fresh, unguessable verification token. Callers must persist the
// returned token before handing it to the client, then compare against the
// persisted value on every subsequent check.
export function generateDnsToken() {
  const bytes = new Uint8Array(TOKEN_BYTES);
  crypto.getRandomValues(bytes);
  return TOKEN_PREFIX + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// True only for tokens this module issues. Used to reject legacy/deterministic
// tokens and any client-supplied string before it is treated as an expected value.
export function isValidDnsToken(token) {
  return typeof token === 'string' && TOKEN_PATTERN.test(token.trim().toLowerCase());
}

// Check whether a TXT record set proves control of the expected token.
// Exact, case-insensitive equality after quote/whitespace normalization —
// substring containment is deliberately rejected.
export function matchDnsToken(txtRecords, expectedToken) {
  if (!Array.isArray(txtRecords) || !isValidDnsToken(expectedToken)) return false;
  const expected = expectedToken.trim().toLowerCase();
  return txtRecords.some(
    (txt) => String(txt).replace(/^"|"$/g, '').trim().toLowerCase() === expected
  );
}