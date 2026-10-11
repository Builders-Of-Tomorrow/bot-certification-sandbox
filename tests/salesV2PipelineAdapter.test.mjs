import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareSalesV2LeadSave } from '../base44/shared/salesV2PipelineAdapter.js';

const actor = { id: 'closer-1', role: 'sales_closer', full_name: 'Closer One' };
const admin = { id: 'admin-1', role: 'admin', full_name: 'Admin One' };
const lead = {
  id: 'lead-1', owner_user_id: 'closer-1', stage: 'assigned',
  updated_date: '2026-09-26T20:00:00.000Z', demo_status: 'none',
};
const now = new Date('2026-09-26T21:00:00.000Z');
const contact = {
  id: 'conv-1', lead_id: 'lead-1', outcome: 'conversation_had',
  occurred_at: '2026-09-26T20:30:00.000Z',
};

function input(overrides = {}) {
  return {
    lead,
    actor,
    expectedUpdatedDate: lead.updated_date,
    fields: {},
    conversations: [],
    now,
    ...overrides,
  };
}
function code(expected) {
  return (error) => error?.code === expected;
}

test('First Contact requires a qualifying conversation', () => {
  assert.throws(() => prepareSalesV2LeadSave(input({ fields: { stage: 'first_contact' } })), code('CONTACT_EVIDENCE_REQUIRED'));
});

test('First Contact succeeds with lead-specific conversation evidence', () => {
  const command = prepareSalesV2LeadSave(input({ fields: { stage: 'first_contact' }, conversations: [contact] }));
  assert.equal(command.update.$set.stage, 'first_contact');
  assert.equal(command.query.stage, 'assigned');
  assert.equal(command.update.$push.stage_history.to_stage, 'first_contact');
});

test('Demo requires booked/completed demo evidence', () => {
  const demoLead = { ...lead, stage: 'discovery' };
  assert.throws(() => prepareSalesV2LeadSave(input({ lead: demoLead, fields: { stage: 'demo', demo_status: 'none' } })), code('DEMO_EVIDENCE_REQUIRED'));
  const command = prepareSalesV2LeadSave(input({ lead: demoLead, fields: { stage: 'demo', demo_status: 'booked' } }));
  assert.equal(command.update.$set.stage, 'demo');
  assert.equal(command.update.$set.demo_status, 'booked');
});

test('Won requires explicit deal confirmation reference', () => {
  const negotiation = { ...lead, stage: 'negotiation' };
  assert.throws(() => prepareSalesV2LeadSave(input({ lead: negotiation, fields: { stage: 'won' } })), code('DEAL_CONFIRMATION_REQUIRED'));
  const command = prepareSalesV2LeadSave(input({ lead: negotiation, fields: { stage: 'won' }, dealConfirmationReference: 'signed proposal 42' }));
  assert.equal(command.update.$set.stage, 'won');
  assert.match(command.update.$push.stage_history.reason, /signed proposal 42/);
});

test('closer cannot reopen a closed lead', () => {
  const closed = { ...lead, stage: 'won' };
  assert.throws(() => prepareSalesV2LeadSave(input({ lead: closed, fields: { stage: 'negotiation' } })), code('REOPEN_APPROVAL_REQUIRED'));
});

test('admin reopen requires and records a reason', () => {
  const closed = { ...lead, stage: 'lost' };
  assert.throws(() => prepareSalesV2LeadSave(input({ lead: closed, actor: admin, fields: { stage: 'negotiation' } })), code('REOPEN_APPROVAL_REQUIRED'));
  const command = prepareSalesV2LeadSave(input({ lead: closed, actor: admin, fields: { stage: 'negotiation' }, reason: 'Prospect re-engaged' }));
  assert.equal(command.update.$set.stage, 'negotiation');
  assert.equal(command.update.$push.stage_history.reason, 'Prospect re-engaged');
});

test('same-stage save creates no stage history', () => {
  const command = prepareSalesV2LeadSave(input({ fields: { stage: 'assigned', notes: 'Keep warm' } }));
  assert.equal(command.update.$set.notes, 'Keep warm');
  assert.equal(command.update.$push, undefined);
});

test('stale version is rejected', () => {
  assert.throws(() => prepareSalesV2LeadSave(input({ expectedUpdatedDate: '2026-09-26T19:00:00.000Z', fields: { notes: 'stale' } })), code('STALE_LEAD'));
});

test('another closer cannot prepare a save', () => {
  assert.throws(() => prepareSalesV2LeadSave(input({ actor: { ...actor, id: 'closer-2' }, fields: { notes: 'nope' } })), code('OWNERSHIP_CHANGED'));
});

test('protected fields are rejected instead of ignored', () => {
  assert.throws(() => prepareSalesV2LeadSave(input({ fields: { owner_user_id: 'closer-2' } })), code('PROTECTED_FIELD'));
});
