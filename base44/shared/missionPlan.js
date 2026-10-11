// Shared mission planning utilities — used by both runMission (live planning)
// and runShadowExecution (shadow planning). Extracted to prevent duplication.

export const CAT_CAP = {
  sales: 'lead_follow_up', marketing: 'email_marketing', seo: 'seo', website: 'website_changes',
  reputation: 'reviews', operations: 'customer_service', competitive: 'email_marketing', financial: 'payments'
};

export const RISK_SCORE = { low: 20, medium: 50, high: 75, critical: 90 };

export function channelFor(requiredTools) {
  const tools = (requiredTools || []).map((t) => String(t).toLowerCase());
  if (tools.includes('email')) return 'email';
  if (tools.includes('calendar')) return 'calendar';
  if (tools.includes('crm') || tools.includes('lead')) return 'lead';
  if (tools.includes('payment') || tools.includes('spend')) return 'payment';
  if (tools.includes('publish') || tools.includes('social')) return 'publish';
  if (tools.includes('booking')) return 'booking';
  return null;
}

export function isValidDraft(channel, payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (channel === 'email') return !!(payload.subject && payload.body && /^\S+@\S+\.\S+$/.test(String(payload.to || '')));
  if (channel === 'calendar') return !!(payload.title && payload.start && payload.end);
  if (channel === 'lead') {
    if (payload.action === 'create_lead') return !!(payload.contact_name && /^\S+@\S+\.\S+$/.test(String(payload.email || '')));
    if (payload.action === 'move_stage') return !!(payload.lead_id && payload.status);
    return false;
  }
  if (channel === 'payment') return !!(payload.amount && payload.recipient);
  if (channel === 'publish') return !!(payload.content && (payload.destination || payload.platform));
  if (channel === 'booking') return !!(payload.title && payload.start && payload.end);
  return false;
}

export function targetFor(channel, payload) {
  if (!payload) return '';
  if (channel === 'email') return String(payload.to || '');
  if (channel === 'calendar') return String(payload.attendee || '');
  if (channel === 'lead') return String(payload.lead_id || payload.email || payload.contact_name || '');
  if (channel === 'payment') return String(payload.recipient || '');
  if (channel === 'publish') return String(payload.destination || payload.platform || '');
  if (channel === 'booking') return String(payload.attendee || payload.title || '');
  return '';
}