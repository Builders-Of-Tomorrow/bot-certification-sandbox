import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { adoptLegacyTemplateBaseline as adopt, validateBaselineAdoption as validate } from '../base44/shared/templateBaselineMigration.js';
import { computeTemplateContentHash } from '../base44/shared/clientScope.js';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const admin = { id: 'admin', role: 'admin', email: 'operator@example.test' };
const clone = value => structuredClone(value);
function fixture(options = {}) {
  const template = { id:'template', name:'Approved baseline', version:'1.1', status:'approved',
    modules:['executive','dashboard','business_twin'], vertical_packs:['general'],
    default_config:{ website_required:false, automation_level:'observe' }, launch_task_templates:[] };
  const config = { id:'config', business_profile_id:'workspace', owner_user_id:'owner',
    business_name:'Existing business', enabled_modules:[...template.modules], vertical_pack:'general',
    website_required:false, created_from_template:true, setup_status:'ready_for_review',
    launch_status:'not_started', created_date:'2026-09-20T00:00:00Z', updated_date:'2026-09-20T00:00:01Z',
    brand_voice:'Keep me', primary_goal:'Keep goal' };
  const profile = { id:'workspace', created_by_id:'owner', automation_level:'observe' };
  const rows = { ClientConfiguration:[config], BusinessProfile:[profile], ClientTemplate:[template],
    TemplateRegistry:[{ id:'registry', template_id:template.id, version:template.version,
      content_hash:computeTemplateContentHash(template), status:'approved' }],
    ClientLaunch:[{ id:'launch', business_profile_id:'workspace', stage:'client_launch' }],
    AuditLog:[], Lead:[{ id:'lead', business_profile_id:'workspace' }],
    Mission:[{ id:'mission', business_profile_id:'workspace' }] };
  const writes = [];
  let seq = 0;
  const entities = new Proxy({}, { get(_,name) {
    const list = rows[name] ||= [];
    return {
      get: async id => {
        const row = list.find(x=>x.id===id);
        if (!row) throw Object.assign(new Error('Not found'), { status:404 });
        return clone(row);
      },
      filter: async (query, _sort, limit=100) => clone(list.filter(x=>Object.entries(query).every(([k,v])=>x[k]===v)).slice(0,limit)),
      create: async data => {
        if (options.failAudit && name==='AuditLog') throw new Error('Audit unavailable');
        const row = { ...clone(data), id:name+'-'+(++seq) }; list.push(row);
        writes.push({name,op:'create'}); return clone(row);
      },
      update: async (id,data) => {
        if (options.failCompletion && name==='AuditLog') throw new Error('Completion unavailable');
        if (options.failConfig && name==='ClientConfiguration') throw new Error('Config unavailable');
        const row=list.find(x=>x.id===id); assert.ok(row);
        Object.assign(row,clone(data)); writes.push({name,op:'update'});
        return clone(row);
      },
    };
  } });
  return { rows, options, writes, client:{entities,asServiceRole:{entities},auth:{me:async()=>admin}},
    body:{configuration_id:'config',business_profile_id:'workspace',template_id:'template',
      reason:'Adopt current approved baseline; preserve original history.',migration_attempt_id:'attempt'} };
}
async function execute(f) {
  const preview = await adopt(f.client,admin,f.body);
  return adopt(f.client,admin,{...f.body,dry_run:false,confirm_existing_workspace:true,
    expected_updated_at:preview.plan.expected_updated_at});
}
function load(file, client, cache = new Map()) {
  const full=path.resolve(file);
  if(cache.has(full)) return cache.get(full);
  const module={exports:{}}; cache.set(full,module.exports);
  const source=ts.transpileModule(readFileSync(full,'utf8'),{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(source,{module,exports:module.exports,Response,Request,Date,
    console:{error(){}},require:spec=>spec.startsWith('npm:@base44/sdk')
      ? {createClientFromRequest:()=>client}
      : load(path.resolve(path.dirname(full),spec),client,cache)});
  return module.exports;
}
test('dry-run identifies existing configuration and performs zero writes',async()=>{
  const f=fixture(); const before=clone(f.rows); const result=await adopt(f.client,admin,f.body);
  assert.equal(result.dry_run,true); assert.equal(result.plan.configuration_id,'config');
  assert.deepEqual(f.rows,before); assert.equal(f.writes.length,0);
});
test('adoption preserves IDs, all business data and other entities; snapshot precedes metadata update',async()=>{
  const f=fixture(); const before=clone(f.rows); const result=await execute(f);
  for (const [key,value] of Object.entries(before.ClientConfiguration[0])) assert.deepEqual(result.configuration[key],value);
  for (const name of ['BusinessProfile','ClientLaunch','Lead','Mission','ClientTemplate','TemplateRegistry']) assert.deepEqual(f.rows[name],before[name]);
  assert.deepEqual(f.writes.map(x=>x.name),['AuditLog','ClientConfiguration','AuditLog']);
  const audit=await validate(f.client,result.configuration,f.rows.BusinessProfile[0],f.rows.ClientTemplate[0]);
  assert.deepEqual(JSON.parse(audit.evidence).original_configuration,before.ClientConfiguration[0]);
});
test('completed attempt can be replayed without another audit or configuration',async()=>{
  const f=fixture(); await execute(f); const before=clone(f.rows);
  const result=await adopt(f.client,admin,{...f.body,dry_run:false});
  assert.equal(result.replayed,true); assert.deepEqual(f.rows,before);
});
test('anonymous, owner, and closer cannot migrate even if entity reads leak',async()=>{
  for (const actor of [null,{id:'owner',role:'user'},{id:'closer',role:'sales_closer'}]) {
    const f=fixture(); await assert.rejects(()=>adopt(f.client,actor,f.body),{status:actor?403:401});
    assert.equal(f.writes.length,0);
  }
});
test('rejects cross-workspace, different owner and conflicting backlink without writes',async()=>{
  for (const mutate of [
    f=>f.rows.ClientConfiguration[0].business_profile_id='foreign',
    f=>f.rows.ClientConfiguration[0].owner_user_id='foreign',
    f=>f.rows.BusinessProfile[0].client_configuration_id='other-config',
  ]) { const f=fixture(); mutate(f); await assert.rejects(()=>adopt(f.client,admin,f.body),{status:409}); assert.equal(f.writes.length,0); }
});
test('rejects changed, draft or revoked template and incompatible modules or vertical',async()=>{
  for (const mutate of [
    f=>f.rows.ClientTemplate[0].modules.push('unknown'),
    f=>f.rows.ClientTemplate[0].status='draft',
    f=>f.rows.TemplateRegistry[0].status='revoked',
    f=>f.rows.ClientConfiguration[0].enabled_modules.pop(),
    f=>f.rows.ClientConfiguration[0].vertical_pack='foreign',
    f=>f.rows.ClientConfiguration[0].website_required=true,
  ]) { const f=fixture(); mutate(f); await assert.rejects(()=>adopt(f.client,admin,f.body),{status:409}); assert.equal(f.writes.length,0); }
});
test('rejects active automation, live launch, duplicate configuration, existing provenance',async()=>{
  for (const mutate of [
    f=>f.rows.BusinessProfile[0].automation_level='managed_autopilot',
    f=>f.rows.ClientLaunch[0].stage='live',
    f=>f.rows.ClientConfiguration.push({...f.rows.ClientConfiguration[0],id:'duplicate'}),
    f=>f.rows.ClientConfiguration[0].template_id='existing',
  ]) { const f=fixture(); mutate(f); await assert.rejects(()=>adopt(f.client,admin,f.body),{status:409}); assert.equal(f.writes.length,0); }
});
test('execution requires explicit confirmation and the reviewed revision',async()=>{
  for(const extra of [{},{confirm_existing_workspace:true,expected_updated_at:'stale'}]) {
    const f=fixture(); await assert.rejects(()=>adopt(f.client,admin,{...f.body,dry_run:false,...extra}),{status:409});
    assert.equal(f.writes.length,0);
  }
});
test('audit failure leaves configuration untouched',async()=>{
  const f=fixture({failAudit:true}); const before=clone(f.rows); await assert.rejects(()=>execute(f));
  assert.deepEqual(f.rows,before);
});
test('interrupted completion stays blocked; same attempt safely completes on retry',async()=>{
  const f=fixture({failCompletion:true}); await assert.rejects(()=>execute(f));
  await assert.rejects(()=>validate(f.client,f.rows.ClientConfiguration[0],f.rows.BusinessProfile[0],f.rows.ClientTemplate[0]));
  f.options.failCompletion=false;
  const result=await adopt(f.client,admin,{...f.body,dry_run:false});
  assert.equal(result.replayed,true); assert.equal(f.rows.AuditLog.length,1);
  await validate(f.client,result.configuration,f.rows.BusinessProfile[0],f.rows.ClientTemplate[0]);
});
test('audit cannot be reused for another configuration or altered baseline',async()=>{
  const f=fixture(); const result=await execute(f);
  for (const field of ['id','business_profile_id','owner_user_id','template_content_hash','baseline_adopted_at']) {
    await assert.rejects(()=>validate(f.client,{...result.configuration,[field]:'tampered'},f.rows.BusinessProfile[0],f.rows.ClientTemplate[0]));
  }
  f.rows.TemplateRegistry[0].status='revoked';
  await assert.rejects(()=>validate(f.client,result.configuration,f.rows.BusinessProfile[0],f.rows.ClientTemplate[0]));
});
test('seven-check gate recognizes audited adoption but blocks missing audit; fingerprint binds adoption',async()=>{
  const f=fixture(); const {configuration}=await execute(f);
  const gate=load('base44/shared/clientIsolation.ts',f.client);
  const checks=await gate.runReadinessChecks(f.client,f.rows.BusinessProfile[0],configuration,f.rows.ClientLaunch[0],f.rows.ClientTemplate[0]);
  assert.equal(checks.length,7); assert.equal(checks[0].status,'pass');
  assert.match(checks[0].evidence,/Original creation provenance is unknown/);
  const changed={...configuration,baseline_migration_audit_id:'missing'};
  assert.notEqual(gate.computeConfigFingerprint(configuration),gate.computeConfigFingerprint(changed));
  const failed=await gate.runReadinessChecks(f.client,f.rows.BusinessProfile[0],changed,f.rows.ClientLaunch[0],f.rows.ClientTemplate[0]);
  assert.equal(failed[0].status,'fail');
});
test('existing save endpoint exposes dry-run only to admin',async()=>{
  const f=fixture(); const handler=load('base44/functions/saveClientConfiguration/entry.ts',f.client).default;
  let response=await handler({json:async()=>({...f.body,intent:'adopt_template_baseline'})});
  assert.equal(response.status,200); assert.equal((await response.json()).dry_run,true);
  f.client.auth.me=async()=>({id:'owner',role:'user'});
  response=await handler({json:async()=>({...f.body,intent:'adopt_template_baseline'})});
  assert.equal(response.status,403); assert.equal(f.writes.length,0);
});
