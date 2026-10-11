// Frontend copy of base44/shared/proofVerification.js — same tier logic.
// Duplicated because frontend (@/ alias = src/) cannot import from base44/shared/.

export const VERIFICATION_TIERS = {
  POTENTIAL: 'potential',
  UNVERIFIED: 'unverified',
  OWNER_VERIFIED: 'owner_verified',
  SYSTEM_VERIFIED: 'system_verified',
  REJECTED: 'rejected',
};

const TIER_RANK = {
  potential: 0,
  unverified: 1,
  owner_verified: 2,
  system_verified: 3,
  rejected: -1,
};

export const TIER_LABELS = {
  potential: 'Potential',
  unverified: 'Unverified',
  owner_verified: 'Owner-Verified',
  system_verified: 'System-Verified',
  rejected: 'Rejected',
};

export const TIER_TONES = {
  potential: 'slate',
  unverified: 'amber',
  owner_verified: 'gold',
  system_verified: 'green',
  rejected: 'red',
};

export function getVerificationTier(entry) {
  if (!entry) return 'potential';
  // Disputed (corrected) entries are always 'rejected', even if they still
  // carry a higher verification_tier from before the correction. This prevents
  // corrected revenue from counting toward verified totals.
  if (entry.disputed) return 'rejected';
  if (entry.verification_tier) return entry.verification_tier;
  if (entry.system_verification_ref) return 'system_verified';
  if (entry.owner_approval) return 'owner_verified';
  if (entry.source === 'estimated' || entry.source === 'simulation') return 'potential';
  return 'unverified';
}

export function canUpgradeTier(currentTier, newTier) {
  if (currentTier === 'rejected') return false;
  if (newTier === 'rejected') return true;
  return TIER_RANK[newTier] >= TIER_RANK[currentTier];
}

export function computeValueTiers(entries) {
  const tiers = { potential: 0, unverified: 0, owner_verified: 0, system_verified: 0, rejected: 0 };
  const counts = { potential: 0, unverified: 0, owner_verified: 0, system_verified: 0, rejected: 0 };

  for (const entry of entries || []) {
    const tier = getVerificationTier(entry);
    const value = Number(entry.revenue_attributed || 0);
    tiers[tier] += value;
    counts[tier] += 1;
  }

  // Only system_verified counts toward verified totals.
  // owner_verified is shown separately as "Owner-reported" (Rule 4).
  const totalVerified = tiers.system_verified;
  const ownerReported = tiers.owner_verified;
  return { tiers, counts, totalVerified, ownerReported };
}

// ── Hardened verification rules (Proof ledger anti-inflation) ──

// Rule 1: Only real external systems can set system_verified.
export const ALLOWED_SYSTEM_SOURCES = [
  'crm', 'stripe', 'accounting', 'calendar', 'invoice', 'payment', 'bookings',
];

export function isRealSystemSource(source) {
  return ALLOWED_SYSTEM_SOURCES.includes(String(source || '').toLowerCase().trim());
}

export function hasNonEmptyEvidenceRef(entry) {
  const ref = String(entry?.system_verification_ref || '').trim();
  return ref.length > 0 && !ref.startsWith('manual-');
}

export function hasNonEmptyActualOutcome(entry) {
  const outcome = String(entry?.actual_outcome || '').trim();
  if (!outcome) return false;
  const lower = outcome.toLowerCase();
  if (lower === 'no measurable outcome.') return false;
  if (lower.startsWith('owner-reported outcome')) return false;
  return true;
}

// Rule 3: "Real" badge requires system_verified + non-empty evidence_ref
// + non-empty actual outcome. Otherwise show "Owner-Reported" or "Unverified".
export function isRealBadge(entry) {
  const tier = getVerificationTier(entry);
  if (tier !== 'system_verified') return false;
  if (!hasNonEmptyEvidenceRef(entry)) return false;
  if (!hasNonEmptyActualOutcome(entry)) return false;
  return true;
}

export function getBadgeLabel(entry) {
  if (isRealBadge(entry)) return 'Real';
  const tier = getVerificationTier(entry);
  if (tier === 'owner_verified') return 'Owner-Reported';
  return 'Unverified';
}

// Rule 7: If evidence says lists are empty, value is null, or no data,
// the entry cannot be promoted past unverified.
export function hasEmptyEvidence(entry) {
  const evidence = String(entry?.evidence || '').toLowerCase();
  const outcome = String(entry?.actual_outcome || '').toLowerCase();

  const emptyPatterns = [
    /\bempty\b/,
    /\bnull\b/,
    /\bno data\b/,
    /\bno measurable/,
  ];

  for (const pattern of emptyPatterns) {
    if (pattern.test(evidence)) return true;
    if (pattern.test(outcome)) return true;
  }

  if (!String(entry?.actual_outcome || '').trim()) return true;

  return false;
}

// Rule 6: Separation of duties — the same user who created or requested
// an entry cannot be the one who promotes it to system_verified.
export function isCreatorOrRequester(entry, user) {
  if (!entry || !user) return false;
  return entry.created_by_id === user.id || entry.owner_user_id === user.id;
}