import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCallTimes, ensureCalendarEvent } from '../base44/shared/callScheduling.js';
const event = {id:'bot12345', extendedProperties:{private:{bot_task_id:'task1',bot_workspace_id:'profile1'}}};
const reply = (status, body = {}) => ({status,ok:status>=200 && status<300,json:async()=>body});
test('valid future times retain their actual instant',()=>{assert.equal(validateCallTimes('2030-01-01T10:00:00-05:00','2030-01-01T10:30:00-05:00',0).start,'2030-01-01T15:00:00.000Z');});
test('missing timezone, past time and invalid duration rejected',()=>{
  assert.throws(()=>validateCallTimes('2030-01-01T10:00','2030-01-01T10:30',0));
  assert.throws(()=>validateCallTimes('2000-01-01T10:00:00Z','2000-01-01T10:30:00Z'));
  assert.throws(()=>validateCallTimes('2030-01-01T10:00:00Z','2030-01-01T09:30:00Z',0));
});
test('retry reads existing event without creating another',async()=>{const methods=[];await ensureCalendarEvent(async(url,options)=>{methods.push(options.method || 'GET');return reply(200,event);},'test-token',event);assert.deepEqual(methods,['GET']);});
test('missing event is created with deterministic id and no attendees',async()=>{const calls=[];await ensureCalendarEvent(async(url,options)=>{calls.push({url,options});return calls.length===1?reply(404):reply(200,event);},'test-token',event);assert.equal(calls[1].options.method,'POST');assert.equal(JSON.parse(calls[1].options.body).id,event.id);assert.equal(JSON.parse(calls[1].options.body).attendees,undefined);});
test('concurrent insert conflict reads the existing event',async()=>{const responses=[reply(404),reply(409),reply(200,event)];await ensureCalendarEvent(async()=>responses.shift(),'test-token',event);assert.equal(responses.length,0);});
test('provider error does not create a second event',async()=>{let count=0;await assert.rejects(()=>ensureCalendarEvent(async()=>{count++;return reply(500);},'test-token',event));assert.equal(count,1);});
test('cancelled and cross-workspace events cannot pass',async()=>{
 await assert.rejects(()=>ensureCalendarEvent(async()=>reply(200,{...event,status:'cancelled'}),'test-token',event));
 await assert.rejects(()=>ensureCalendarEvent(async()=>reply(200,{...event,extendedProperties:{private:{bot_task_id:'task1',bot_workspace_id:'other'}}}),'test-token',event));
});
