import { SalesPipelineError, prepareLeadSalesSave } from './salesPipelineCore.js';

const V2_PROFILE_ID = 'sales-v2';
const V2_ALLOWED_FIELDS = new Set([
  'stage', 'priority', 'next_follow_up', 'next_task', 'notes',
  'estimated_value', 'do_not_contact', 'demo_status', 'demo_at',
]);

function fail(code, message) {
  throw new SalesPipelineError(code, message);
}

function cleanText(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/**
 * Adapt SalesV2Lead/SalesV2Conversation records to the canonical sales core.
 * This is translation only: stage policy remains owned by salesPipelineCore.js.
 */
export function prepareSalesV2LeadSave({
  lead,
  actor,
  expectedUpdatedDate,
  fields,
  conversations = [],
  dealConfirmationReference = '',
  reason = '',
  now = new Date(),
}) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    fail('INVALID_FIELDS', 'Expected a plain field object.');
  }
  for (const key of Object.keys(fields)) {
    if (!V2_ALLOWED_FIELDS.has(key)) {
      fail('PROTECTED_FIELD', `Field cannot be changed through Sales V2: ${key}`);
    }
  }

  const coreLead = {
    ...lead,
    status: lead?.stage,
    business_profile_id: V2_PROFILE_ID,
    lead_stage: undefined,
  };
  const coreActor = {
    ...actor,
    authorizedBusinessProfileIds: [V2_PROFILE_ID],
  };
  const coreFields = {};
  for (const [key, value] of Object.entries(fields)) {
    coreFields[key === 'stage' ? 'status' : key] = value;
  }
  const coreConversations = (Array.isArray(conversations) ? conversations : []).map((conversation) => ({
    ...conversation,
    business_profile_id: V2_PROFILE_ID,
  }));

  const targetStage = Object.prototype.hasOwnProperty.call(fields, 'stage') ? fields.stage : lead?.stage;
  const reference = cleanText(dealConfirmationReference, 500);
  const reasonText = cleanText(reason, 500);
  const historyParts = [];
  if (reasonText) historyParts.push(reasonText);
  if (targetStage === 'won' && reference) historyParts.push(`Deal confirmation: ${reference}`);

  const dealConfirmation = targetStage === 'won' && reference
    ? {
        confirmed: true,
        lead_id: lead.id,
        business_profile_id: V2_PROFILE_ID,
        reference,
      }
    : null;

  const command = prepareLeadSalesSave({
    lead: coreLead,
    actor: coreActor,
    businessProfileId: V2_PROFILE_ID,
    expectedUpdatedDate,
    fields: coreFields,
    conversations: coreConversations,
    dealConfirmation,
    reason: historyParts.join(' | '),
    now,
  });

  const update = {};
  if (command.update.$set) {
    const set = { ...command.update.$set };
    if (Object.prototype.hasOwnProperty.call(set, 'status')) {
      set.stage = set.status;
      delete set.status;
    }
    if (Object.keys(set).length) update.$set = set;
  }
  if (command.update.$unset) update.$unset = { ...command.update.$unset };
  if (command.update.$push) update.$push = { ...command.update.$push };

  return {
    unchanged: command.unchanged,
    query: {
      id: lead.id,
      owner_user_id: lead.owner_user_id,
      updated_date: expectedUpdatedDate,
      stage: lead.stage,
    },
    update,
  };
}
