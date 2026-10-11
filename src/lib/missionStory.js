// Shared helpers for the Mission Story owner experience.
// Translates backend terminology into owner-friendly language.

// Category → capability mapping (mirrors base44/shared/missionPlan.js CAT_CAP)
const CAT_CAP = {
  sales: 'lead_follow_up',
  marketing: 'email_marketing',
  seo: 'seo',
  website: 'website_changes',
  reputation: 'reviews',
  operations: 'customer_service',
  competitive: 'email_marketing',
  financial: 'payments',
};

export function capabilityForMission(mission, opportunity, shadowActions) {
  if (opportunity?.category && CAT_CAP[opportunity.category]) {
    return CAT_CAP[opportunity.category];
  }
  if (shadowActions?.length > 0 && shadowActions[0]?.capability) {
    return shadowActions[0].capability;
  }
  return 'customer_service';
}

// Owner-friendly autonomy level translations — no technical jargon in the headline
export const AUTONOMY_OWNER = {
  observe: {
    label: 'Observe Only',
    short: 'SHADOW',
    explanation: 'BOT watches your business and recommends actions. Nothing happens automatically — you decide everything.',
    why: 'BOT is still building a verified track record for this type of work.',
  },
  recommend: {
    label: 'Recommend Only',
    short: 'ASSIST',
    explanation: 'BOT can prepare actions for you, but you still approve everything before anything is sent or done.',
    why: 'BOT has earned enough trust to help prepare work, but not to act on its own yet.',
  },
  guarded_autopilot: {
    label: 'Limited Autonomy',
    short: 'LIMITED AUTO',
    explanation: 'BOT can take approved low-risk actions on its own, within the spending and risk limits you set. Higher-risk actions still need your approval.',
    why: 'BOT has demonstrated good judgment and has your permission to handle routine tasks within your guardrails.',
  },
  managed_autopilot: {
    label: 'Expanded Autonomy',
    short: 'MANAGED AUTO',
    explanation: 'BOT manages broader execution within your guardrails. You set the boundaries; BOT works within them.',
    why: 'BOT has a strong verified track record and your confidence to manage this area with less oversight.',
  },
};

export function autonomyOwner(level) {
  return AUTONOMY_OWNER[level] || AUTONOMY_OWNER.observe;
}

// Owner-friendly verification tier translations
export const TIER_OWNER = {
  system_verified: {
    label: 'SYSTEM VERIFIED',
    explanation: 'BOT confirmed this result through a connected system.',
    tone: 'green',
  },
  owner_verified: {
    label: 'OWNER VERIFIED',
    explanation: 'You confirmed this result.',
    tone: 'gold',
  },
  unverified: {
    label: 'UNVERIFIED',
    explanation: 'BOT has not confirmed this result yet. The claimed value is not counted as proven.',
    tone: 'amber',
  },
  potential: {
    label: 'POTENTIAL',
    explanation: 'This is an estimate, not a measured result.',
    tone: 'slate',
  },
  rejected: {
    label: 'REJECTED',
    explanation: 'This claimed result was corrected or rejected. It is not counted as proven value.',
    tone: 'red',
  },
};

export function tierOwner(tier) {
  return TIER_OWNER[tier] || TIER_OWNER.unverified;
}

// Audit log action types that prove a live external action was executed
export const EXECUTION_ACTIONS = new Set([
  'task_executed',
  'email_sent',
  'calendar_event_created',
  'lead_updated',
  'lead_stage_changed',
  'payment_processed',
  'content_published',
  'booking_created',
  'follow_up_sent',
]);

export function isExecutionAuditLog(log) {
  return EXECUTION_ACTIONS.has(log?.action) || log?.result === 'executed' || log?.result === 'success';
}

export { CAT_CAP };