import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openMerchant,openProvider } from '../src/db.js';
import { seed } from '../src/fixtures.js';
import { SimulatedProvider, PaystackTestReadOnly } from '../src/providers.js';
import { investigate, approveRefund, executeRefund, readAudit } from '../src/investigation.js';
function setup(t, persistent=false) {
  const dir=persistent?mkdtempSync(join(tmpdir(),'resolvepay-')):null;
  const a=dir?join(dir,'merchant.sqlite'):':memory:', b=dir?join(dir,'provider.sqlite'):':memory:';
  const m=openMerchant(a),p=openProvider(b);seed(m,p);
  t.after(()=>{try{m.close()}catch{};try{p.close()}catch{};if(dir)rmSync(dir,{recursive:true,force:true});});
  return {m,p,a,b,provider:new SimulatedProvider(p)};
}
const expected={
 'paid-not-delivered':'FULFILMENT_REVIEW','paid-delivered':'DELIVERED','cancelled-paid':'REFUND_REVIEW',
 pending:'UNKNOWN',failed:'PAYMENT_NOT_SUCCESSFUL','wrong-amount':'ESCALATE','wrong-customer':'ESCALATE',
 'wrong-currency':'ESCALATE','missing-provider':'UNKNOWN','delivery-unknown':'ESCALATE','forged-receipt':'ESCALATE'
};
for(const [id,decision] of Object.entries(expected))test('decision: '+id,async t=>{
  const {m,provider}=setup(t);const result=await investigate(m,provider,id);
  assert.equal(result.decision,decision);assert.equal(result.mode,'simulation');
  assert.equal(result.evidence.find(x=>x.id==='claim').trusted,false);
});
test('forged reference never reaches provider',async t=>{
  const {m,provider}=setup(t);let calls=0;provider.verify=async()=>{calls++;throw new Error()};
  assert.equal((await investigate(m,provider,'forged-receipt')).decision,'ESCALATE');assert.equal(calls,0);
});
test('provider unavailable -> UNKNOWN, not failed or paid',async t=>{
 const {m,p}=setup(t);assert.equal((await investigate(m,new SimulatedProvider(p,{verifyUnavailable:true}),'cancelled-paid')).decision,'UNKNOWN');
});
test('refund lookup unavailable -> no false fulfilment/refund statement',async t=>{
 const {m,p}=setup(t);assert.equal((await investigate(m,new SimulatedProvider(p,{refundLookupUnavailable:true}),'cancelled-paid')).decision,'UNKNOWN');
});
test('no human approval or unknown intent means no refund',async t=>{
 const {m,p,provider}=setup(t);await assert.rejects(approveRefund(m,provider,'cancelled-paid',''),/approval/);
 await assert.rejects(executeRefund(m,provider,'fake'),/Unknown approval/);
 assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,0);
});
for(const id of ['wrong-amount','wrong-customer','wrong-currency','forged-receipt','paid-delivered','pending','failed'])
 test('refund not approved: '+id,async t=>{
  const {m,p,provider}=setup(t);await assert.rejects(approveRefund(m,provider,id,'owner'),/not eligible/);
  assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,0);
 });
test('two cases cannot approve two full refunds for the same transaction',async t=>{
 const {m,provider}=setup(t);m.prepare('INSERT INTO cases VALUES(?,?,?,?,?,?)').run('second','order_cancelled-paid','repeat','test_cancelled-paid',2599,'GBP');
 const a=await approveRefund(m,provider,'cancelled-paid','owner'),b=await approveRefund(m,provider,'second','owner');
 assert.equal(a.id,b.id);assert.equal(m.prepare('SELECT count(*) n FROM intents').get().n,1);
});
test('timeout after remote commit survives restart and never repeats refund',async t=>{
 const {m,p,a,b}=setup(t,true);const i=await approveRefund(m,new SimulatedProvider(p),'cancelled-paid','owner');
 assert.equal((await executeRefund(m,new SimulatedProvider(p,{timeoutAfterCommit:true}),i.id)).state,'unknown');
 assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,1);
 m.close();p.close();
 const mr=openMerchant(a),pr=openProvider(b);t.after(()=>{try{mr.close()}catch{};try{pr.close()}catch{}});
 const next=await executeRefund(mr,new SimulatedProvider(pr),i.id);assert.equal(next.state,'completed');
 const again=await executeRefund(mr,new SimulatedProvider(pr),i.id);assert.equal(again.provider_refund_id,next.provider_refund_id);
 assert.equal(pr.prepare('SELECT count(*) n FROM refunds').get().n,1);
 assert.equal(readAudit(mr,'cancelled-paid').filter(e=>e.kind==='refund_attempt').length,1);
 assert.equal((await investigate(mr,new SimulatedProvider(pr),'cancelled-paid')).decision,'REFUND_CONFIRMED');
});
test('timeout before remote commit remains uncertain; no blind retry',async t=>{
 const {m,p,provider}=setup(t);const i=await approveRefund(m,provider,'cancelled-paid','owner');
 assert.equal((await executeRefund(m,new SimulatedProvider(p,{timeoutBeforeCommit:true}),i.id)).state,'unknown');
 assert.equal((await executeRefund(m,provider,i.id)).state,'unknown');assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,0);
});
test('concurrent repeated execution records exactly one simulated refund',async t=>{
 const {m,p,provider}=setup(t);const i=await approveRefund(m,provider,'cancelled-paid','owner');
 await Promise.all(Array.from({length:8},()=>executeRefund(m,provider,i.id)));
 assert.equal((await executeRefund(m,provider,i.id)).state,'completed');
 assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,1);
 assert.equal(readAudit(m,'cancelled-paid').filter(e=>e.kind==='refund_attempt').length,1);
});
test('order delivered after owner approval blocks refund',async t=>{
 const {m,p,provider}=setup(t);const i=await approveRefund(m,provider,'cancelled-paid','owner');
 m.prepare("UPDATE orders SET fulfillment='delivered' WHERE id=?").run(i.order_id);
 assert.equal((await executeRefund(m,provider,i.id)).state,'blocked');assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,0);
});
test('changed payment status after approval blocks refund',async t=>{
 const {m,p,provider}=setup(t);const i=await approveRefund(m,provider,'cancelled-paid','owner');p.prepare("UPDATE payments SET status='pending' WHERE reference=?").run(i.reference);
 assert.equal((await executeRefund(m,provider,i.id)).state,'blocked');assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,0);
});
test('unexpected existing refund requires manual reconciliation',async t=>{
 const {m,p,provider}=setup(t);const i=await approveRefund(m,provider,'cancelled-paid','owner');
 p.prepare('INSERT INTO refunds(id,payment_reference,amount,state,intent_id,currency) VALUES(?,?,?,?,?,?)').run('external',i.reference,123,'processed','other_case','GBP');
 assert.equal((await executeRefund(m,provider,i.id)).state,'blocked');assert.equal(p.prepare('SELECT count(*) n FROM refunds').get().n,1);
});
test('approval conflict on changed claimed amount',async t=>{
 const {m,provider}=setup(t);m.prepare('UPDATE cases SET claimed_amount=? WHERE id=?').run(1,'cancelled-paid');
 assert.equal((await investigate(m,provider,'cancelled-paid')).decision,'ESCALATE');
});
test('Paystack adapter rejects live keys, avoids writes and strips sensitive fields',async t=>{
 assert.throws(()=>new PaystackTestReadOnly('sk_live_abc'),/TEST/);
 const fetchMock=async(url,options)=>{
  assert.match(url,/\/transaction\/verify\/test_ref$/);assert.equal(options.headers.Authorization,'Bearer sk_test_example');
  return {ok:true,json:async()=>({status:true,data:{reference:'test_ref',domain:'test',status:'success',amount:50,currency:'NGN',customer:{customer_code:'cust',email:'private@example.com'},authorization:{card_type:'private'}}})};
 };
 const provider=new PaystackTestReadOnly('sk_test_example',fetchMock);
 assert.deepEqual(await provider.verify('test_ref'),{reference:'test_ref',status:'success',amount:50,currency:'NGN',customer:'cust'});
 await assert.rejects(provider.refund(),/disabled/);
});
test('Paystack adapter does not treat top-level success as successful payment',async()=>{
 const provider=new PaystackTestReadOnly('sk_test_example',async()=>({ok:true,json:async()=>({status:true,data:{reference:'ref',domain:'test',status:'pending',amount:50,currency:'NGN'}})}));
 assert.equal((await provider.verify('ref')).status,'pending');
});
test('Paystack adapter rejects live payload despite test key',async()=>{
 const provider=new PaystackTestReadOnly('sk_test_example',async()=>({ok:true,json:async()=>({status:true,data:{reference:'ref',domain:'live',status:'success',amount:50,currency:'NGN'}})}));
 await assert.rejects(provider.verify('ref'),/non-test/);
});
