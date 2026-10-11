// Offline unit/fixture tests only. These do NOT certify Base44 RLS or live UI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  MAIN_SALES_STAGES, SIDE_SALES_STAGES, SALES_STAGES, SalesPipelineError,
  isSalesStage, salesStageLabel, describeSalesStage, partitionSalesLeads,
  prepareLeadSalesSave,
} from '../src/lib/salesPipelineCore.js';

const lead = Object.freeze({
  id: 'fictional-lead-a', business_profile_id: 'fictional-workspace-a',
  owner_user_id: 'fictional-closer-a', status: 'assigned', lead_stage: 'new',
  updated_date: '2026-09-26T04:00:00.000Z', demo_status: 'none',
  notes: 'Original shared notes', stage_history: [],
});
const actor = Object.freeze({
  id: 'fictional-closer-a', role: 'sales_closer', full_name: 'Fictional Closer',
  authorizedBusinessProfileIds: ['fictional-workspace-a'],
});
const contact = Object.freeze({
  id: 'fictional-conversation-a', lead_id: lead.id,
  business_profile_id: lead.business_profile_id,
  outcome: 'conversation_had', occurred_at: '2026-09-26T04:30:00.000Z',
});
function input(overrides = {}) {
  return { lead: structuredClone(lead), actor: structuredClone(actor),
    businessProfileId: lead.business_profile_id, expectedUpdatedDate: lead.updated_date,
    fields: { notes: 'Updated shared notes' }, conversations: [],
    now: new Date('2026-09-26T05:00:00.000Z'), ...overrides };
}
function errorCode(code) { return error => error instanceof SalesPipelineError && error.code === code; }
function rejects(overrides, code) { assert.throws(() => prepareLeadSalesSave(input(overrides)), errorCode(code)); }
// Simulates conditional update semantics only; not a database/RLS emulator.
function fixtureApply(record, command) {
  if (!Object.entries(command.query).every(([key, value]) => record[key] === value)) return 0;
  Object.assign(record, structuredClone(command.update.$set || {}));
  for (const key of Object.keys(command.update.$unset || {})) delete record[key];
  for (const [key, value] of Object.entries(command.update.$push || {})) {
    (record[key] ||= []).push(structuredClone(value));
  }
  return 1;
}

test('approved pipeline is exact; Nurture is separate and queues are not stages', () => {
  assert.deepEqual(MAIN_SALES_STAGES, ['assigned','first_contact','discovery','demo','proposal','negotiation','won','lost']);
  assert.deepEqual(SIDE_SALES_STAGES, ['nurture']);
  assert.equal(new Set(SALES_STAGES).size, 9);
  assert.equal(isSalesStage('unassigned'), false);
  assert.equal(isSalesStage('needs_review'), false);
  assert.ok(Object.isFrozen(SALES_STAGES));
});
for (const value of ['new_lead', 'qualified', 'ready_to_call', 'contacted', 'follow_up', 'new', 'research_needed', 'ready_to_contact', 'demo_scheduled', 'demo_completed', '__proto__', 'constructor', 'toString', 'unknown', '']) {
  test(`legacy/unknown stage stays visible for review: ${JSON.stringify(value)}`, () => {
    const state = describeSalesStage({ ...lead, status: value });
    assert.equal(state.queue, 'needs_review');
    assert.equal(state.stage, null);
    assert.equal(salesStageLabel(value), 'Needs review');
  });
}
test('blank unowned record is unassigned, never automatically Assigned', () => {
  assert.equal(describeSalesStage({ id: 'fictional-new' }).queue, 'unassigned');
  assert.equal(describeSalesStage({ ...lead, owner_user_id: '' }).queue, 'needs_review');
});
test('authoritative status is not overwritten by a legacy lead_stage label', () => {
  assert.equal(describeSalesStage({ ...lead, status: 'discovery', lead_stage: 'new' }).stage, 'discovery');
});
test('partition accounts for every input and leaves source records unchanged', () => {
  const rows = [...SALES_STAGES.map((status, i) => ({ ...lead, id: `fictional-${i}`, status })),
    { ...lead, id: 'fictional-legacy', status: 'follow_up' }, { id: 'fictional-new' }];
  const before = structuredClone(rows);
  const p = partitionSalesLeads(rows);
  const accounted = [...Object.values(p.byStage).flat(), ...p.unassigned, ...p.needsReview];
  assert.equal(accounted.length, rows.length);
  assert.equal(new Set(accounted.map(row => row.id)).size, rows.length);
  assert.equal(p.byStage.nurture.length, 1);
  assert.equal(p.needsReview.length, 1);
  assert.equal(p.unassigned.length, 1);
  assert.deepEqual(rows, before);
});
test('null partition input is an error rather than silently empty data', () => {
  assert.throws(() => partitionSalesLeads(null), errorCode('INVALID_LEADS'));
});

test('unauthenticated save is rejected', () => rejects({ actor: null }, 'UNAUTHORIZED'));
test('unsupported role is rejected', () => rejects({ actor: { ...actor, role: 'viewer' } }, 'UNAUTHORIZED'));
test('another closer cannot prepare a save', () => rejects({ actor: { ...actor, id: 'fictional-closer-b' } }, 'OWNERSHIP_CHANGED'));
test('tenant mismatch is rejected', () => rejects({ businessProfileId: 'fictional-workspace-b' }, 'WORKSPACE_FORBIDDEN'));
test('caller-provided workspace without verified membership is insufficient', () => rejects({ actor: { ...actor, authorizedBusinessProfileIds: [] } }, 'WORKSPACE_FORBIDDEN'));
test('admin also requires verified workspace membership', () => rejects({ actor: { ...actor, role: 'admin', authorizedBusinessProfileIds: [] } }, 'WORKSPACE_FORBIDDEN'));
test('missing expected version is rejected', () => rejects({ expectedUpdatedDate: undefined }, 'STALE_LEAD'));
test('stale expected version is rejected', () => rejects({ expectedUpdatedDate: '2026-09-25T04:00:00.000Z' }, 'STALE_LEAD'));
for (const field of ['owner_user_id', 'business_profile_id', 'assignment_history', 'stage_history', 'lead_stage', 'is_sample', 'customer_status', 'recurring_revenue']) {
  test(`protected/non-sales field rejected: ${field}`, () => rejects({ fields: { [field]: 'tamper' } }, 'PROTECTED_FIELD'));
}
test('array fields are rejected', () => rejects({ fields: [] }, 'INVALID_FIELDS'));
test('oversized notes are rejected', () => rejects({ fields: { notes: 'x'.repeat(20001) } }, 'INVALID_VALUE'));
test('invalid call outcome is rejected', () => rejects({ fields: { call_status: 'maybe' } }, 'INVALID_VALUE'));
test('invalid do-not-contact type is rejected', () => rejects({ fields: { do_not_contact: 'false' } }, 'INVALID_VALUE'));
test('invalid money is rejected', () => rejects({ fields: { estimated_value: NaN } }, 'INVALID_VALUE'));
test('calendar-invalid follow-up date is rejected', () => rejects({ fields: { next_follow_up: '2026-02-30' } }, 'INVALID_DATE'));
test('datetime requires an explicit timezone', () => rejects({ fields: { demo_at: '2026-09-26T12:00:00' } }, 'INVALID_DATE'));
test('empty optional dates use unset, not an invalid empty string', () => {
  const c = prepareLeadSalesSave(input({ fields: { next_follow_up: '', demo_at: null } }));
  assert.deepEqual(c.update, { $unset: { next_follow_up: '', demo_at: '' } });
});
test('notes save does not change pipeline, history, finances, or source objects', () => {
  const args = input();
  const before = structuredClone(args);
  const c = prepareLeadSalesSave(args);
  assert.deepEqual(c.update, { $set: { notes: 'Updated shared notes' } });
  assert.deepEqual(args, before);
});
test('legacy lead can retain notes without being silently migrated', () => {
  const c = prepareLeadSalesSave(input({ lead: { ...lead, status: 'new_lead' } }));
  assert.deepEqual(c.update, { $set: { notes: 'Updated shared notes' } });
  assert.equal(c.query.status, 'new_lead');
});
test('legacy-to-canonical transition requires a migration decision', () => rejects({
  lead: { ...lead, status: 'new_lead' }, fields: { status: 'assigned' },
}, 'LEGACY_REVIEW_REQUIRED'));
test('same-stage save creates no fake stage-history event', () => {
  const c = prepareLeadSalesSave(input({ fields: { status: 'assigned' } }));
  assert.equal(c.unchanged, true);
  assert.deepEqual(c.update, {});
});
test('unknown target is rejected rather than coerced', () => rejects({ fields: { status: 'follow_up' } }, 'INVALID_STAGE'));
for (const outcome of ['no_answer', 'voicemail', 'follow_up_scheduled', 'not_interested']) {
  test(`${outcome} alone is not First Contact evidence`, () => rejects({
    fields: { status: 'first_contact' }, conversations: [{ ...contact, outcome }],
  }, 'CONTACT_EVIDENCE_REQUIRED'));
}
test('wrong-tenant conversation cannot establish First Contact', () => rejects({
  fields: { status: 'first_contact' }, conversations: [{ ...contact, business_profile_id: 'fictional-workspace-b' }],
}, 'CONTACT_EVIDENCE_REQUIRED'));
test('wrong-lead conversation cannot establish First Contact', () => rejects({
  fields: { status: 'first_contact' }, conversations: [{ ...contact, lead_id: 'fictional-lead-b' }],
}, 'CONTACT_EVIDENCE_REQUIRED'));
test('future conversation cannot establish First Contact', () => rejects({
  fields: { status: 'first_contact' }, conversations: [{ ...contact, occurred_at: '2026-10-01T12:00:00Z' }],
}, 'CONTACT_EVIDENCE_REQUIRED'));
test('logged conversation produces one conditional stage update and audit event', () => {
  const c = prepareLeadSalesSave(input({ fields: { status: 'first_contact' }, conversations: [contact] }));
  assert.equal(c.update.$set.status, 'first_contact');
  assert.equal(c.update.$push.stage_history.from_stage, 'assigned');
  assert.equal(c.update.$push.stage_history.to_stage, 'first_contact');
  assert.equal(c.query.owner_user_id, actor.id);
  assert.equal(c.query.business_profile_id, lead.business_profile_id);
  assert.equal(c.query.updated_date, lead.updated_date);
  assert.equal(c.query.status, 'assigned');
});
for (const demoStatus of ['booked', 'completed']) {
  test(`Demo preserves separate ${demoStatus} booking state`, () => {
    const c = prepareLeadSalesSave(input({ fields: { status: 'demo', demo_status: demoStatus } }));
    assert.deepEqual(c.update.$set, { status: 'demo', demo_status: demoStatus });
  });
}
for (const demoStatus of ['none', 'no_show', 'cancelled']) {
  test(`${demoStatus} is insufficient for a new Demo stage`, () => rejects({
    fields: { status: 'demo', demo_status: demoStatus },
  }, 'DEMO_EVIDENCE_REQUIRED'));
}
test('conversation commitment alone never marks Won', () => rejects({
  fields: { status: 'won' }, conversations: [{ ...contact, outcome: 'successful_commitment', commitment_type: 'deal' }],
}, 'DEAL_CONFIRMATION_REQUIRED'));
test('Won confirmation for another tenant is rejected', () => rejects({
  fields: { status: 'won' }, dealConfirmation: { confirmed: true, lead_id: lead.id, business_profile_id: 'fictional-workspace-b', reference: 'fictional-agreement' },
}, 'DEAL_CONFIRMATION_REQUIRED'));
test('confirmed Won does not mark paid, activate a client, or generate revenue', () => {
  const c = prepareLeadSalesSave(input({ fields: { status: 'won' }, dealConfirmation: {
    confirmed: true, lead_id: lead.id, business_profile_id: lead.business_profile_id, reference: 'fictional-agreement',
  } }));
  assert.deepEqual(c.update.$set, { status: 'won' });
  assert.deepEqual(Object.keys(c.update).sort(), ['$push', '$set']);
});
test('Nurture is an explicit side-stage change', () => {
  const c = prepareLeadSalesSave(input({ lead: { ...lead, status: 'proposal' }, fields: { status: 'nurture' } }));
  assert.equal(c.update.$set.status, 'nurture');
  assert.equal(c.update.$push.stage_history.from_stage, 'proposal');
});
test('closer cannot silently reopen a closed deal', () => rejects({
  lead: { ...lead, status: 'lost' }, fields: { status: 'discovery' },
}, 'REOPEN_APPROVAL_REQUIRED'));
test('admin reopening needs a reason', () => rejects({
  actor: { ...actor, role: 'admin' }, lead: { ...lead, status: 'lost' }, fields: { status: 'discovery' },
}, 'REOPEN_APPROVAL_REQUIRED'));
test('admin reopening records the reason', () => {
  const c = prepareLeadSalesSave(input({ actor: { ...actor, role: 'admin' }, lead: { ...lead, status: 'lost' },
    fields: { status: 'discovery' }, reason: 'Owner confirmed renewed discussion.' }));
  assert.equal(c.update.$push.stage_history.reason, 'Owner confirmed renewed discussion.');
});
test('fixture: notes and follow-up survive a save/read round trip', () => {
  const record = structuredClone(lead);
  const c = prepareLeadSalesSave(input({ fields: { notes: 'Keep this note', next_follow_up: '2026-09-30' } }));
  assert.equal(fixtureApply(record, c), 1);
  const reloaded = JSON.parse(JSON.stringify(record));
  assert.equal(reloaded.notes, 'Keep this note');
  assert.equal(reloaded.next_follow_up, '2026-09-30');
  assert.equal(reloaded.status, 'assigned');
});
test('fixture: reassignment after preparation makes conditional save fail', () => {
  const record = structuredClone(lead);
  const c = prepareLeadSalesSave(input());
  record.owner_user_id = 'fictional-closer-b';
  assert.equal(fixtureApply(record, c), 0);
  assert.equal(record.notes, lead.notes);
});
test('fixture: newer notes version prevents an old form overwriting it', () => {
  const record = structuredClone(lead);
  const c = prepareLeadSalesSave(input());
  record.updated_date = '2026-09-26T04:59:00.000Z';
  record.notes = 'Another writer saved this';
  assert.equal(fixtureApply(record, c), 0);
  assert.equal(record.notes, 'Another writer saved this');
});
test('core has no network, SDK, storage, or execution imports', async () => {
  const source = await readFile(new URL('../src/lib/salesPipelineCore.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(source, /\b(fetch\s*\(|localStorage\.|sessionStorage\.|base44\.|eval\s*\(|import\s*\()/);
});
