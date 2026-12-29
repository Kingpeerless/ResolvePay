import { createHash } from 'node:crypto';
import { tx } from './db.js';
import { validCurrency,validMinorAmount } from '../public/money.js';

export class UncertainOutcome extends Error {}
export class SimulatedProvider {
  mode='simulation';
  constructor(db, faults={}) { this.db=db; this.faults=faults; }
  async verify(reference) {
    if(this.faults.verifyUnavailable) throw new UncertainOutcome('Payment service unavailable');
    return this.db.prepare('SELECT * FROM payments WHERE reference=?').get(reference) ?? null;
  }
  async findRefund(reference) {
    if(this.faults.refundLookupUnavailable) throw new UncertainOutcome('Refund lookup unavailable');
    return this.db.prepare('SELECT * FROM refunds WHERE payment_reference=?').get(reference) ?? null;
  }
  async refund({reference, amount, currency, intentId}) {
    // Only simulated funds. Separate database deliberately emulates the external system of record.
    if(!validCurrency(currency)||!validMinorAmount(amount))throw new Error('Invalid refund amount or currency');
    if(this.faults.timeoutBeforeCommit) throw new UncertainOutcome('Timeout before response (no confirmed outcome)');
    const value=tx(this.db,()=>{
      const existing=this.db.prepare('SELECT * FROM refunds WHERE intent_id=?').get(intentId);
      if(existing) {
        if(existing.payment_reference!==reference || existing.amount!==amount || existing.currency!==currency) throw new Error('Idempotency key payload conflict');
        return existing;
      }
      if(this.db.prepare('SELECT 1 FROM refunds WHERE payment_reference=?').get(reference)) throw new Error('Refund already exists');
      const p=this.db.prepare('SELECT * FROM payments WHERE reference=?').get(reference);
      if(!p || p.status!=='success' || p.amount!==amount || p.currency!==currency) throw new Error('Payment is not eligible for full refund');
      const id='sim_'+createHash('sha256').update(intentId).digest('hex').slice(0,20);
      this.db.prepare('INSERT INTO refunds(id,payment_reference,amount,state,intent_id,currency) VALUES(?,?,?,?,?,?)').run(id, reference, amount, 'processed', intentId, currency);
      return this.db.prepare('SELECT * FROM refunds WHERE id=?').get(id);
    });
    if(this.faults.timeoutAfterCommit) throw new UncertainOutcome('Provider recorded refund but response was lost');
    return value;
  }
}

export class PaystackTestReadOnly {
  mode='paystack-test-read-only';
  #key; #fetch; #verified=new Map();
  constructor(key, fetchImpl=fetch) {
    if(typeof key!=='string'||!/^sk_test_[A-Za-z0-9_-]+$/.test(key)) throw new Error('Paystack TEST secret key required; live keys are rejected');
    this.#key=key; this.#fetch=fetchImpl;
  }
  async #get(path) {
    const response=await this.#fetch('https://api.paystack.co'+path,{method:'GET',headers:{Authorization:'Bearer '+this.#key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw new UncertainOutcome('Paystack read was unavailable: HTTP '+response.status);
    const result=await response.json();if(result.status!==true)throw new UncertainOutcome('Paystack did not confirm the requested lookup');return result;
  }
  async verify(reference) {
    if(typeof reference!=='string'||!reference||reference.length>150)throw new Error('Invalid transaction reference');
    this.#verified.delete(reference);
    const result=await this.#get('/transaction/verify/'+encodeURIComponent(reference));const d=result.data;
    if(!d||d.domain!=='test')throw new Error('Refusing absent or non-test provider data');
    if(d.reference!==reference||!validMinorAmount(d.amount)||!validCurrency(d.currency)||typeof d.status!=='string')throw new UncertainOutcome('Malformed or mismatched provider record');
    const customer=typeof d.customer?.customer_code==='string'&&d.customer.customer_code?d.customer.customer_code:'unlinked';
    // Store the verified transaction ID only for the subsequent, scoped refund lookup.
    const id=Number.isSafeInteger(d.id)&&d.id>0?d.id:null;
    this.#verified.set(reference,{id,currency:d.currency,createdAt:d.created_at??d.createdAt,amount:d.amount});
    return {reference,amount:d.amount,status:d.status,currency:d.currency,customer};
  }
  async findRefund(reference) {
    const context=this.#verified.get(reference);if(!context?.id)throw new UncertainOutcome('Verify the bound test transaction before refund lookup');
    // List refunds by independently verified transaction ID, NOT the customer's refund reference.
    const list=await this.#get('/refund?transaction='+encodeURIComponent(context.id)+'&perPage=50&page=1');
    if(!Array.isArray(list.data)||list.data.length>50)throw new UncertainOutcome('Malformed refund list');
    const items=list.data;
    // Reject any irrelevant/live row, even if the service unexpectedly ignored the filter.
    if(items.some(r=>r?.domain!=='test'||r.transaction!==context.id||r.currency!==context.currency||!validMinorAmount(r.amount)||!Number.isSafeInteger(r.id)||r.id<=0||typeof r.status!=='string'))throw new UncertainOutcome('Refund evidence not bound to this test transaction');
    if(list.meta&&(list.meta.next!==undefined&&list.meta.next!==null&&list.meta.next!==false||Number(list.meta.pageCount)>1||Number(list.meta.total)>items.length))throw new UncertainOutcome('Incomplete refund list; more pages need review');
    if(items.length===50||items.length>1)throw new UncertainOutcome('Multiple or potentially incomplete refund records require manual reconciliation');
    if(!items.length){
      // Recent test transactions only: the provider's documented list endpoints are time limited.
      const created=Date.parse(context.createdAt);if(!Number.isFinite(created)||created>Date.now()+60000||Date.now()-created>365*86400000)throw new UncertainOutcome('Cannot establish absence of refunds outside the recent test transaction window');
      return null;
    }
    const r=items[0];const state=['processed','pending','processing','failed','needs-attention','reversed'].includes(r.status)?r.status:'unknown';
    return {id:'paystack-test-refund-'+r.id,payment_reference:reference,amount:r.amount,currency:r.currency,state};
  }
  async refund(){throw new Error('External refunds disabled');}
}
