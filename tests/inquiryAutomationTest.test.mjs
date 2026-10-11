import test from 'node:test';
import assert from 'node:assert/strict';
import { runInquiryAutomationTest } from '../base44/shared/inquiryAutomationTest.js';
function fixture({role = 'admin', paused = false, corrupt = false, failure = false} = {}) {
  const writes = [];
  let task;
  const client = { auth: { me: async () => ({id:'owner',role}) }, entities: {
    BusinessProfile: {get: async id => ({id, automation_paused:paused})},
    AutomationTestRun: {create: async data => {writes.push(['run',data]); return {...data,id:'run1'};}, update: async (id,data) => {writes.push(['result',data]); return {...data,id};}},
    Task: {create: async data => { if(failure) throw Error('unavailable'); task = {...data,id:'task1'}; writes.push(['task',data]); return task; }, get: async () => corrupt ? {...task,business_profile_id:'wrong'} : task}
  }};
  return {client,writes};
}
test('non-admin cannot create test records',async()=>{const f=fixture({role:'sales_closer'});const r=await runInquiryAutomationTest(f.client,{business_profile_id:'p1'});assert.equal(r.status,403);assert.equal(f.writes.length,0);});
test('pause blocks test writes',async()=>{const f=fixture({paused:true});const r=await runInquiryAutomationTest(f.client,{business_profile_id:'p1'});assert.equal(r.status,409);assert.equal(f.writes.length,0);});
test('successful test creates one sample task and verifies it',async()=>{const f=fixture();const r=await runInquiryAutomationTest(f.client,{business_profile_id:'p1'});assert.equal(r.status,200);assert.equal(f.writes.filter(x=>x[0]==='task').length,1);assert.equal(f.writes.find(x=>x[0]==='task')[1].is_sample,true);assert.equal(r.body.run.task_id,'task1');});
test('mismatched task cannot pass',async()=>{const f=fixture({corrupt:true});const r=await runInquiryAutomationTest(f.client,{business_profile_id:'p1'});assert.equal(r.status,503);assert.equal(f.writes.at(-1)[1].status,'failed');});
test('failed task creation records failure without retry',async()=>{const f=fixture({failure:true});const r=await runInquiryAutomationTest(f.client,{business_profile_id:'p1'});assert.equal(r.status,503);assert.equal(f.writes.at(-1)[1].status,'failed');});
