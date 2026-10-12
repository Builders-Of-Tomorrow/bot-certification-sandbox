// Offline policy/handler tests. These do NOT certify hosted Base44 FLS/RLS.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const schema = name => JSON.parse(fs.readFileSync(path.join(root, 'base44/entities', name + '.jsonc')));
const adminRule = { user_condition: { role: 'admin' } };
const user = { id: 'owner-a', email: 'owner-a@example.test', role: 'user' };
const admin = { id: 'admin', email: 'admin@example.test', role: 'admin' };
const owner = (id, extra = {}) => ({ id, created_by_id: user.id, business_profile_id: 'bp-a', ...extra });
const baseData = () => ({
  BusinessProfile: [owner('bp-a')],
  Mission: [owner('m-a', { status: 'approved', name: 'Test mission', approval_required: true, expected_value: 0, expected_cost: 0 })],
  Approval: [owner('ma-a', { status: 'approved', mission_id: 'm-a' })],
  Lead: [owner('l-a', { owner_user_id: user.id, business_name: 'Test', status: 'new_lead', do_not_contact: false })],
  TrustProfile: [owner('tp-a', { owner_user_id: user.id, capability: 'lead_follow_up', trust_score: 50, trust_ceiling: 100, autonomy_level: 'recommend', allowed_spend: 100, max_risk_score: 100 })],
  ProofEntry: [owner('p-a', { action: 'Test proof', revenue_attributed: 123 })],
});

function mockClient(actor = user, input = baseData()) {
  const data = structuredClone(input), writes = [];
  const matches = (r, q) => Object.entries(q).every(([key, val]) => r[key] === val);
  const entities = service => new Proxy({}, { get(_, name) {
    data[name] ||= [];
    const rows = data[name];
    const protect = fields => {
      if (service || actor.role === 'admin') return;
      const file = path.join(root, 'base44/entities', name + '.jsonc');
      if (!fs.existsSync(file)) return;
      const s = schema(name);
      for (const key of Object.keys(fields)) if (s.properties?.[key]?.rls?.write?.user_condition?.role === 'admin') throw new Error('Mock: protected field used without service role: ' + name + '.' + key);
    };
    return {
      get: async id => structuredClone(rows.find(r => r.id === id) || null),
      filter: async q => structuredClone(rows.filter(r => matches(r, q))),
      list: async () => structuredClone(rows),
      create: async fields => { protect(fields); if (name === 'AuditLog' && !service && actor.role !== 'admin') throw new Error('Mock: direct audit denied'); const row = { id: name + '-' + rows.length, created_by_id: actor.id, ...structuredClone(fields) }; rows.push(row); writes.push({ name, service, fields }); return structuredClone(row); },
      bulkCreate: async fields => Promise.all(fields.map(f => entities(service)[name].create(f))),
      update: async (id, fields) => { protect(fields); const row = rows.find(r => r.id === id); if (!row) throw new Error('Missing record'); Object.assign(row, structuredClone(fields)); writes.push({ name, service, fields }); return structuredClone(row); },
      updateMany: async (query, ops) => { protect({ ...ops.$set, ...ops.$push, ...ops.$unset }); const found = rows.filter(r => matches(r, query)); for (const row of found) { Object.assign(row, structuredClone(ops.$set || {})); for (const key of Object.keys(ops.$unset || {})) delete row[key]; for (const [key, value] of Object.entries(ops.$push || {})) (row[key] ||= []).push(structuredClone(value)); } writes.push({ name, service, query, ops }); return { updated: found.length }; },
    };
  }});
  const client = { auth: { me: async () => actor }, entities: entities(false), asServiceRole: { entities: entities(true), integrations: { Core: { InvokeLLM: async () => ({}) } } } };
  return { client, data, writes };
}

function load(file, client, cache = new Map(), simulateOutsideQuarantine = false) {
  const full = path.join(root, file);
  if (cache.has(full)) return cache.get(full);
  const module = { exports: {} }; cache.set(full, module.exports);
  let source = fs.readFileSync(full, 'utf8');
  // Test-only in-memory variant; app files and hosted quarantine stay unchanged.
  if (simulateOutsideQuarantine) {
    assert.ok(['base44/functions/runMission/entry.ts', 'base44/functions/recordOutcome/entry.ts'].includes(file));
    assert.match(source, /const QUARANTINE_EXTERNAL_SERVICES = true;/);
    source = source.replace('const QUARANTINE_EXTERNAL_SERVICES = true;', 'const QUARANTINE_EXTERNAL_SERVICES = false;');
  }
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const requireLocal = spec => spec.startsWith('npm:@base44/sdk') ? { createClientFromRequest: () => client } : load(path.relative(root, path.resolve(path.dirname(full), spec)), client, cache);
  const context = { module, exports: module.exports, require: requireLocal, Response, Request, console: { error() {} }, TextEncoder, btoa, Date, fetch: async () => { throw new Error('External network is forbidden in this test.'); } };
  vm.runInNewContext(compiled, context, { filename: full });
  cache.set(full, module.exports); return module.exports;
}

async function invoke(name, body, actor = user, data = baseData(), simulateOutsideQuarantine = false) {
  const state = mockClient(actor, data);
  const handler = load('base44/functions/' + name + '/entry.ts', state.client, new Map(), simulateOutsideQuarantine).default;
  const response = await handler({ json: async () => body });
  return { ...state, status: response.status, body: await response.json() };
}

// Explicit offline policy simulation, with mocked SDK and forbidden network.
const invokePolicy = (name, body, actor = user, data = baseData()) => invoke(name, body, actor, data, true);

test('Actual mission and outcome quarantine blocks SDK access and all writes', async () => {
  for (const name of ['runMission', 'recordOutcome']) {
    let accesses = 0;
    const forbidden = new Proxy({}, { get() { accesses++; throw new Error('Quarantine must not access SDK'); } });
    const handler = load('base44/functions/' + name + '/entry.ts', forbidden).default;
    const response = await handler({ json: async () => ({ mission_id: 'm-a', quarantine: false }) });
    assert.equal(response.status, 423);
    assert.equal((await response.json()).code, 'SANDBOX_EXTERNAL_SERVICE_BLOCKED');
    assert.equal(accesses, 0);
  }
});

test('Every requested lock is native field rls.write; all numeric TrustProfile fields are protected', () => {
  const requested = {
    TrustProfile: 'trust_score trust_ceiling autonomy_level allowed_spend max_risk_score allowed_actions prohibited_actions successful_actions failed_actions owner_approval_rate rollback_count rollback_rate owner_overrides estimate_accuracy cost_accuracy policy_compliance owner_feedback_score avg_confidence avg_business_value trust_change_log downgrade_reason last_change_explanation',
    Mission: 'status approval_required approval_requirements execution_running execution_started_at execution_idempotency_key actual_cost attributed_revenue progress progress_percent',
    AITask: 'status requires_approval approval_required execution_running execution_started_at execution_idempotency_key risk_score risk_level actual_cost result evidence proof_entry_id',
    Lead: 'owner_user_id owner assignment_history stage_history do_not_contact do_not_contact_reason',
  };
  for (const [name, fields] of Object.entries(requested)) for (const key of fields.split(' ')) assert.deepEqual(schema(name).properties[key].rls.write, adminRule, name + '.' + key);
  for (const [key, field] of Object.entries(schema('TrustProfile').properties)) if (field.type === 'number') assert.deepEqual(field.rls.write, adminRule, key);
  for (const name of ['Approval', 'ProofEntry', 'ProofLedger']) {
    const editable = name === 'Approval' ? ['owner_decision', 'decision_reason', 'decided_date', 'decision_by', 'decision_at'] : name === 'ProofEntry' ? ['disputed', 'correction_notes'] : [];
    for (const [key, field] of Object.entries(schema(name).properties)) if (!editable.includes(key)) assert.deepEqual(field.rls.write, adminRule, name + '.' + key);
  }
  for (const name of ['TrustProfile', 'ProofLedger']) assert.deepEqual(schema(name).rls.delete, adminRule);
  assert.deepEqual(schema('AuditLog').rls.create, adminRule);
});

test('Ownership helper rejects other clients, including if a read layer accidentally returns the record', () => {
  const { assertOwner } = load('base44/shared/fieldSecurity.js', {});
  for (const name of ['TrustProfile', 'Mission', 'AITask', 'Approval', 'ProofEntry', 'ProofLedger', 'Lead', 'BusinessProfile']) {
    const mine = owner('x', { owner_user_id: user.id });
    assert.equal(assertOwner(user, mine, name).id, 'x');
    assert.throws(() => assertOwner(user, { ...mine, created_by_id: 'other', owner_user_id: 'other' }, name), /not owned/);
    assert.equal(assertOwner(admin, { ...mine, created_by_id: 'other' }, name).id, 'x');
  }
});

test('Mission cancellation succeeds; resume requires a mission approval', async () => {
  let r = await invoke('transitionMission', { mission_id: 'm-a', status: 'cancelled' });
  assert.equal(r.status, 200); assert.equal(r.body.mission.status, 'cancelled');
  const data = baseData(); data.Mission[0].status = 'cancelled'; data.Approval[0].status = 'pending';
  r = await invoke('transitionMission', { mission_id: 'm-a', status: 'approved' }, user, data);
  assert.equal(r.status, 403); assert.equal(r.writes.length, 0);
  data.Approval[0].status = 'approved';
  r = await invoke('transitionMission', { mission_id: 'm-a', status: 'approved' }, user, data);
  assert.equal(r.status, 200); assert.equal(r.body.mission.status, 'approved');
});

test('Mission endpoint rejects unsupported status, other owner and forged task-only approval', async () => {
  assert.equal((await invoke('transitionMission', { mission_id: 'm-a', status: 'running' })).status, 400);
  const data = baseData(); data.Mission[0].created_by_id = 'other';
  assert.equal((await invoke('transitionMission', { mission_id: 'm-a', status: 'cancelled' }, user, data)).status, 403);
  data.Mission[0].created_by_id = user.id; data.Mission[0].status = 'cancelled'; data.Approval[0].task_id = 'task-a';
  assert.equal((await invoke('transitionMission', { mission_id: 'm-a', status: 'approved' }, user, data)).status, 403);
});

test('RunMission cannot bypass approval by using a default false approval flag', async () => {
  const data = baseData(); data.Mission[0].approval_required = false; data.Approval = [];
  const r = await invokePolicy('runMission', { mission_id: 'm-a' }, user, data);
  assert.equal(r.status, 403); assert.equal(r.writes.length, 0);
});

test('Approval decisions allow only approved/rejected/modified and record the authenticated actor', async () => {
  for (const decision of ['approved', 'rejected', 'modified']) {
    const data = baseData(); data.Approval[0].status = 'pending';
    const r = await invoke('decideApproval', { approval_id: 'ma-a', decision, decision_by: 'forged' }, user, data);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.approval.decision_by, user.email);
    assert.equal(r.body.approval.status, decision);
    assert.ok(r.writes.every(w => w.name !== 'AuditLog' || w.service));
  }
  for (const decision of ['pending', 'expired', 'cancelled', 'completed']) assert.equal((await invoke('decideApproval', { approval_id: 'ma-a', decision })).status, 400);
});

test('Approval linked records must belong to the same client and workspace', async () => {
  const data = baseData(); data.Approval[0].status = 'pending'; data.Mission[0].business_profile_id = 'bp-other';
  const r = await invoke('decideApproval', { approval_id: 'ma-a', decision: 'approved' }, user, data);
  assert.equal(r.status, 403); assert.equal(r.writes.length, 0);
});

test('Users and closers create self-owned leads through service role', async () => {
  for (const role of ['user', 'sales_closer', 'admin']) {
    const actor = { ...user, role };
    const r = await invoke('saveClientLead', { fields: { business_name: 'New lead', contact_name: 'Contact', phone: '123' } }, actor);
    assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.lead.owner_user_id, actor.id);
    assert.ok(r.writes.find(w => w.name === 'Lead' && w.service));
  }
});

test('Lead creation rejects injected ownership and preserves all other sales fields', async () => {
  assert.equal((await invoke('saveClientLead', { fields: { business_name: 'Forged', owner_user_id: 'other' } })).status, 403);
  const r = await invoke('saveClientLead', { lead_id: 'l-a', fields: { business_name: 'Edited', contact_name: 'New contact', website: 'https://example.test', status: 'contacted' } });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.lead.owner_user_id, user.id); assert.equal(r.body.lead.contact_name, 'New contact');
  assert.equal(r.body.lead.stage_history[0].by_user_id, user.id);
  assert.equal(r.writes.find(w => w.name === 'Lead').query.owner_user_id, user.id);
});

test('Do-not-contact, ownership, and fabricated stage history are blocked in lead endpoints', async () => {
  for (const name of ['saveClientLead', 'saveCloserLead']) {
    for (const fields of [{ do_not_contact: true }, { owner_user_id: 'other' }, { stage_history: [{ to_stage: 'won' }] }]) {
      const r = await invoke(name, { lead_id: 'l-a', fields }); assert.equal(r.status, 403); assert.equal(r.writes.length, 0);
    }
  }
});

test('Existing closer stage saves use service role with an atomic owner restriction', async () => {
  const r = await invoke('saveCloserLead', { lead_id: 'l-a', fields: { status: 'contacted', notes: 'Saved' } }, { ...user, role: 'sales_closer' });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.lead.stage_history[0].to_stage, 'contacted');
  const w = r.writes.find(w => w.name === 'Lead'); assert.equal(w.service, true); assert.equal(w.query.owner_user_id, user.id);
});

test('Proof corrections accept client notes but reject replacement figures and evidence', async () => {
  const r = await invoke('correctRecord', { entity: 'proof', id: 'p-a', notes: 'Please review this.' });
  assert.equal(r.status, 200); assert.equal(r.body.record.revenue_attributed, 123); assert.equal(r.body.record.disputed, true);
  assert.deepEqual(Object.keys(r.writes.find(w => w.name === 'ProofEntry').fields).sort(), ['correction_notes', 'disputed']);
  for (const corrected_values of [{ revenue_attributed: 999999 }, { actual_outcome: 'Forged' }]) {
    const denied = await invoke('correctRecord', { entity: 'proof', id: 'p-a', notes: 'Change', corrected_values }); assert.equal(denied.status, 403); assert.equal(denied.writes.length, 0);
  }
});

test('Admins retain proof correction rights', async () => {
  const r = await invoke('correctRecord', { entity: 'proof', id: 'p-a', notes: 'Verified', corrected_values: { revenue_attributed: 456 } }, admin);
  assert.equal(r.status, 200); assert.equal(r.body.record.revenue_attributed, 456);
});

test('Client manual outcomes are saved only as owner-reported, unverified, with no trust change', async () => {
  const r = await invokePolicy('recordOutcome', { mission_id: 'm-a', revenue_attributed: 999999, outcome_notes: 'Client says so.' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.owner_reported, true);
  assert.equal(r.body.proof.owner_reported, true);
  assert.equal(r.body.proof.verification_tier, 'unverified');
  assert.match(r.body.proof.actual_outcome, /Owner-reported/);
  assert.equal(r.body.trust_delta, 0);
  assert.ok(!r.writes.some(w => w.name === 'TrustProfile'), 'owner-reported figures must not move Trust');
  assert.ok(r.writes.filter(w => ['Mission', 'ProofEntry', 'AuditLog', 'BusinessMemory'].includes(w.name)).every(w => w.service));
});

test('Owners can decide approvals and missions the service role created for them (owner_user_id)', async () => {
  const data = baseData();
  Object.assign(data.Mission[0], { created_by_id: 'service_x', owner_user_id: user.id });
  Object.assign(data.Approval[0], { created_by_id: 'service_x', owner_user_id: user.id, status: 'pending' });
  const r = await invoke('decideApproval', { approval_id: 'ma-a', decision: 'approved' }, user, data);
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.approval.status, 'approved');
  const other = baseData();
  Object.assign(other.Approval[0], { created_by_id: 'service_x', owner_user_id: 'someone-else', status: 'pending' });
  assert.equal((await invoke('decideApproval', { approval_id: 'ma-a', decision: 'approved' }, user, other)).status, 403);
});

test('Owners cannot owner-verify figures they reported themselves', async () => {
  const data = baseData(); Object.assign(data.ProofEntry[0], { owner_reported: true, verification_tier: 'unverified', owner_user_id: user.id });
  const r = await invoke('upgradeProofVerification', { proof_entry_id: 'p-a', verification_tier: 'owner_verified', evidence: 'self' }, user, data);
  assert.equal(r.status, 403); assert.equal(r.writes.filter(w => w.name !== 'AuditLog').length, 0);
});

test('Client mission creation is allowed with server-owned approval and execution fields', async () => {
  const r = await invoke('createClientMission', { business_profile_id: 'bp-a', fields: { name: 'My mission', goal: 'Organize inquiries' } });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.mission.approval_required, true); assert.equal(r.body.mission.status, 'awaiting_approval');
  assert.equal((await invoke('createClientMission', { business_profile_id: 'bp-a', fields: { name: 'Bypass', approval_required: false } })).status, 403);
});

test('Approved task execution writes proof and mission progress through service role', async () => {
  const data = baseData();
  data.AITask = [owner('t-a', { mission_id: 'm-a', status: 'approved', title: 'Create lead', capability: 'lead_follow_up', estimated_cost: 0, risk_score: 0 })];
  data.Approval.push(owner('ta-a', { status: 'approved', mission_id: 'm-a', task_id: 't-a', evidence: JSON.stringify({ channel: 'lead', payload: { action: 'create_lead', contact_name: 'Test Person', email: 'test@example.test', business_name: 'Test company' } }) }));
  const r = await invoke('executeTask', { approval_id: 'ta-a' }, user, data);
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.data.AITask[0].status, 'completed'); assert.equal(r.data.Mission[0].progress, 100);
  assert.ok(r.writes.filter(w => ['AITask', 'Mission', 'ProofEntry', 'AuditLog'].includes(w.name)).every(w => w.service));
  data.Approval[1].status = 'pending';
  const denied = await invoke('executeTask', { approval_id: 'ta-a' }, user, data);
  assert.equal(denied.status, 409); assert.equal(denied.writes.filter(w => w.name !== 'AuditLog').length, 0);
});

test('Admin outcome flow updates proof, mission figures and trust through service role', async () => {
  const data = baseData(); data.Mission[0].approval_required = false;
  const r = await invokePolicy('recordOutcome', { mission_id: 'm-a', revenue_attributed: 200, cost: 100 }, admin, data);
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.data.Mission[0].attributed_revenue, 200);
  assert.ok(r.writes.some(w => w.name === 'TrustProfile')); assert.ok(r.writes.filter(w => ['TrustProfile', 'Mission', 'ProofEntry', 'AuditLog'].includes(w.name)).every(w => w.service));
});


test('Client outcome completion derives figures from immutable executed-task proof', async () => {
  const data = baseData();
  data.AITask = [owner('t-a', { mission_id: 'm-a', status: 'completed', proof_entry_id: 'p-a' })];
  Object.assign(data.ProofEntry[0], { task_id: 't-a', mission_id: 'm-a', source: 'real', outcome_idempotency_key: 'task_execution:t-a', revenue_attributed: 200, cost: 100, leads_created: 1 });
  const r = await invokePolicy('recordOutcome', { mission_id: 'm-a', revenue_attributed: 0, outcome_notes: 'Client note, not authoritative evidence.' }, user, data);
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.proof.revenue_attributed, 200); assert.equal(r.body.proof.leads_created, 1);
  assert.match(r.body.proof.actual_outcome, /reconciled/); assert.equal(r.body.proof.correction_notes, 'Client note, not authoritative evidence.');
  assert.ok(r.writes.filter(w => ['TrustProfile', 'Mission', 'ProofEntry', 'AuditLog'].includes(w.name)).every(w => w.service));
  const denied = await invokePolicy('recordOutcome', { mission_id: 'm-a', revenue_attributed: 999999 }, user, data);
  assert.equal(denied.status, 403); assert.equal(denied.writes.length, 0);
});
