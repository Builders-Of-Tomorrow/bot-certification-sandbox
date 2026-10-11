/**
 * Canonical sales pipeline core. Sales V2 backend guards use this module; legacy Lead migration remains separate.
 *
 * This module has no SDK, network, storage, or automation dependencies. It builds
 * validated commands; it never executes them. Live adoption requires a verified
 * data backup, reviewed legacy records, coordinated reader/writer/schema changes,
 * and real-role RLS/tenant tests. UI use alone provides NO access protection.
 *
 * The server must supply actor, workspace membership, lead and conversations
 * from authenticated, authorized reads, NEVER from an untrusted request body.
 * Lead.status is the sole proposed pipeline field. lead_stage is legacy evidence,
 * not a second writable pipeline. Unassigned/review queues are not sales stages.
 */
export const MAIN_SALES_STAGES = Object.freeze([
  'assigned', 'first_contact', 'discovery', 'demo', 'proposal',
  'negotiation', 'won', 'lost',
]);
export const SIDE_SALES_STAGES = Object.freeze(['nurture']);
export const SALES_STAGES = Object.freeze([...MAIN_SALES_STAGES, ...SIDE_SALES_STAGES]);
const labels = Object.freeze({
  assigned: 'Assigned', first_contact: 'First Contact', discovery: 'Discovery',
  demo: 'Demo', proposal: 'Proposal', negotiation: 'Negotiation',
  won: 'Won', lost: 'Lost', nurture: 'Nurture',
});
const stageSet = new Set(SALES_STAGES);
const roles = new Set(['admin', 'user', 'sales_closer']);
const temporal = new Set(['next_follow_up', 'last_contacted', 'demo_at', 'offer_date', 'won_date', 'lost_date']);
const dateTimes = new Set(['last_contacted', 'demo_at']);
const allowedFields = new Set([
  'status', 'priority', 'next_follow_up', 'next_task', 'next_action_owner',
  'notes', 'last_contacted', 'estimated_value', 'demo_status', 'demo_at',
  'call_status', 'contact_method', 'person_spoken_with', 'what_they_said',
  'what_they_cared_about', 'questions_objections', 'interest', 'demo_outcome',
  'offer_presented', 'offer_date', 'won_date', 'lost_date', 'lost_reason',
  'do_not_contact', 'do_not_contact_reason',
]);
const enums = {
  priority: ['unscored', 'high', 'medium', 'low'],
  demo_status: ['none', 'booked', 'completed', 'no_show', 'cancelled'],
  call_status: ['not_called', 'no_answer', 'voicemail', 'connected'],
  interest: ['unknown', 'not_interested', 'open_to_discussion', 'interested'],
};

export class SalesPipelineError extends Error {
  constructor(code, message) { super(message); this.name = 'SalesPipelineError'; this.code = code; }
}
function fail(code, message) { throw new SalesPipelineError(code, message); }
function nonempty(value) { return typeof value === 'string' && value.trim().length > 0; }
export function isSalesStage(value) { return stageSet.has(value); }
export function salesStageLabel(value) { return stageSet.has(value) ? labels[value] : 'Needs review'; }

export function describeSalesStage(lead) {
  const status = lead?.status;
  if (!nonempty(status) && !nonempty(lead?.lead_stage) && !nonempty(lead?.owner_user_id)) {
    return { queue: 'unassigned', stage: null, reason: 'No assignment or stage recorded.' };
  }
  if (!stageSet.has(status)) {
    return { queue: 'needs_review', stage: null, reason: 'Missing, legacy, or unknown status; no automatic mapping.' };
  }
  if (status === 'assigned' && !nonempty(lead?.owner_user_id)) {
    return { queue: 'needs_review', stage: null, reason: 'Assigned requires an actual owner.' };
  }
  return { queue: status === 'nurture' ? 'nurture' : ['won', 'lost'].includes(status) ? 'closed' : 'active', stage: status, reason: '' };
}

export function partitionSalesLeads(leads) {
  if (!Array.isArray(leads)) fail('INVALID_LEADS', 'Expected a lead array.');
  const byStage = Object.fromEntries(SALES_STAGES.map(stage => [stage, []]));
  const unassigned = [];
  const needsReview = [];
  for (const lead of leads) {
    const state = describeSalesStage(lead);
    if (state.stage) byStage[state.stage].push(lead);
    else if (state.queue === 'unassigned') unassigned.push(lead);
    else needsReview.push(lead);
  }
  return { byStage, unassigned, needsReview };
}

function assertAccess(lead, actor, businessProfileId, expectedUpdatedDate) {
  if (!actor || !nonempty(actor.id) || !roles.has(actor.role)) fail('UNAUTHORIZED', 'A supported authenticated user is required.');
  if (!lead || !nonempty(lead.id)) fail('LEAD_NOT_FOUND', 'A stored lead is required.');
  if (!nonempty(businessProfileId) || lead.business_profile_id !== businessProfileId ||
      !Array.isArray(actor.authorizedBusinessProfileIds) || !actor.authorizedBusinessProfileIds.includes(businessProfileId)) {
    fail('WORKSPACE_FORBIDDEN', 'Verified workspace membership and a matching lead tenant are required.');
  }
  if (actor.role !== 'admin' && lead.owner_user_id !== actor.id) fail('OWNERSHIP_CHANGED', 'This lead is not assigned to this user.');
  if (!nonempty(expectedUpdatedDate) || expectedUpdatedDate !== lead.updated_date) {
    fail('STALE_LEAD', 'Reload the lead before saving; the version is missing or changed.');
  }
}
function validTemporal(key, value) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return false;
  if (dateTimes.has(key)) return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    validTemporal('next_follow_up', value.slice(0, 10));
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toISOString().slice(0, 10) === value;
}

/** Build one conditional lead save; callers MUST verify updated===1 on execution. */
export function prepareLeadSalesSave({ lead, actor, businessProfileId, expectedUpdatedDate,
  fields, conversations = [], dealConfirmation = null, reason = '', now = new Date() }) {
  assertAccess(lead, actor, businessProfileId, expectedUpdatedDate);
  if (!fields || typeof fields !== 'object' || Array.isArray(fields) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(fields))) fail('INVALID_FIELDS', 'Expected a plain field object.');
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) fail('INVALID_TIME', 'A valid server time is required.');
  const set = {};
  const unset = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!allowedFields.has(key)) fail('PROTECTED_FIELD', `Field cannot be changed through this save: ${key}`);
    if (temporal.has(key)) {
      if (value === '' || value == null) { unset[key] = ''; continue; }
      if (!validTemporal(key, value)) fail('INVALID_DATE', `Invalid date or timestamp: ${key}`);
    } else if (Object.hasOwn(enums, key)) {
      if (!enums[key].includes(value)) fail('INVALID_VALUE', `Invalid value: ${key}`);
    } else if (key === 'estimated_value') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) fail('INVALID_VALUE', 'Estimated value must be a non-negative number.');
    } else if (key === 'do_not_contact') {
      if (typeof value !== 'boolean') fail('INVALID_VALUE', 'Do-not-contact must be a boolean.');
    } else if (typeof value !== 'string' || value.length > 20000) {
      fail('INVALID_VALUE', `Expected text of at most 20000 characters: ${key}`);
    }
    set[key] = value;
  }
  const changedStage = Object.hasOwn(set, 'status') && set.status !== lead.status;
  if (Object.hasOwn(set, 'status') && !stageSet.has(set.status)) fail('INVALID_STAGE', 'Use the approved pipeline; legacy stages require review.');
  if (changedStage) {
    const current = describeSalesStage(lead);
    if (!current.stage) fail('LEGACY_REVIEW_REQUIRED', 'This lead needs an explicit migration decision; saving must not silently map it.');
    if (!nonempty(lead.owner_user_id)) fail('ASSIGNMENT_REQUIRED', 'Assign an owner before moving this lead.');
    if (['won', 'lost'].includes(lead.status) && (actor.role !== 'admin' || !nonempty(reason))) {
      fail('REOPEN_APPROVAL_REQUIRED', 'Reopening a closed lead requires an admin and a recorded reason.');
    }
    if (set.status === 'first_contact') {
      const actualContact = Array.isArray(conversations) && conversations.some(c =>
        c && nonempty(c.id) && c.lead_id === lead.id && c.business_profile_id === businessProfileId &&
        ['conversation_had', 'successful_commitment'].includes(c.outcome) &&
        validTemporal('last_contacted', c.occurred_at) && Date.parse(c.occurred_at) <= now.getTime());
      if (!actualContact) fail('CONTACT_EVIDENCE_REQUIRED', 'A logged conversation is required; attempts and voicemail are not First Contact.');
    }
    if (set.status === 'demo' && !['booked', 'completed'].includes(set.demo_status ?? lead.demo_status)) {
      fail('DEMO_EVIDENCE_REQUIRED', 'Record the booked or completed demo separately from the pipeline stage.');
    }
    if (set.status === 'won' && (!dealConfirmation || dealConfirmation.confirmed !== true ||
        dealConfirmation.lead_id !== lead.id || dealConfirmation.business_profile_id !== businessProfileId ||
        !nonempty(dealConfirmation.reference))) {
      fail('DEAL_CONFIRMATION_REQUIRED', 'A deliberate, lead-specific deal confirmation is required; a conversation alone cannot mark Won.');
    }
  }
  if (set.status === lead.status) delete set.status;
  const update = {};
  if (Object.keys(set).length) update.$set = set;
  if (Object.keys(unset).length) update.$unset = unset;
  if (changedStage) update.$push = { stage_history: {
    at: now.toISOString(), from_stage: lead.status, to_stage: fields.status,
    by_user_id: actor.id, by_name: actor.full_name || actor.id,
    ...(nonempty(reason) ? { reason: reason.trim().slice(0, 500) } : {}),
  } };
  return {
    unchanged: Object.keys(update).length === 0,
    query: { id: lead.id, business_profile_id: businessProfileId, owner_user_id: lead.owner_user_id,
      updated_date: expectedUpdatedDate, status: lead.status },
    update,
  };
}
