import test from 'node:test';
import assert from 'node:assert/strict';
import { receiveRequest } from '../base44/shared/websiteRequest.js';
const body = { submission_id: '12345678-1234-1234-1234-123456789012', contact_name: 'Test Person', business_name: 'Test Business', email: 'test@example.com', needs: 'Follow-up help', contact_consent: true };
function fixture() {
  const rows = [];
  return { rows, async filter(q) { return rows.filter(r => Object.entries(q).every(([k,v]) => r[k] === v)); }, async create(v) { rows.push({ ...v, created_date: new Date().toISOString() }); } };
}
const req = value => new Request('https://example.com', { method: 'POST', body: JSON.stringify(value) });
test('valid request persists only permitted fields and a retry does not add another', async () => {
 const db = fixture();
 assert.equal((await receiveRequest(req({ ...body, status:'closed', review_notes:'forged', owner_user_id:'forged' }), db)).status, 200);
 assert.equal(db.rows.length, 1); assert.equal(db.rows[0].status, 'new'); assert.equal(db.rows[0].review_notes, ''); assert.equal(db.rows[0].owner_user_id, undefined);
 await receiveRequest(req(body),db); assert.equal(db.rows.length,1);
});
test('invalid fields, missing consent, oversized body and wrong method never persist', async () => {
 const db=fixture();
 for (const invalid of [{...body,email:'invalid'},{...body,needs:''},{...body,contact_consent:false},{...body,phone:{}},null]) assert.equal((await receiveRequest(req(invalid),db)).status,400);
 assert.equal((await receiveRequest(req({...body,needs:'x'.repeat(15000)}),db)).status,413);
 assert.equal((await receiveRequest(new Request('https://example.com'),db)).status,405);
 assert.equal(db.rows.length,0);
});
test('honeypot causes no write',async()=>{const db=fixture(); assert.equal((await receiveRequest(req({...body,company_url:'spam'}),db)).status,200); assert.equal(db.rows.length,0);});
test('per-email burst limit stops a sixth request',async()=>{const db=fixture(); for(let i=0;i<5;i++) await receiveRequest(req({...body,submission_id:'1234567890123456-'+i}),db); assert.equal((await receiveRequest(req({...body,submission_id:'1234567890123456-6'}),db)).status,429);assert.equal(db.rows.length,5);});
test('storage failure propagates instead of reporting success',async()=>{const db=fixture(); db.create=async()=>{throw new Error('unavailable');}; await assert.rejects(receiveRequest(req(body),db),/unavailable/);});
