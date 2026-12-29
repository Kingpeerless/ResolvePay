import { audit, readAudit, tx } from './db.js';
import { createHash } from 'node:crypto';
import { validCurrency,validMinorAmount as safeMoney } from '../public/money.js';
function getCase(db,id) {
  const c=db.prepare('SELECT * FROM cases WHERE id=?').get(id);
  if(!c) throw new Error('Case not found');
  const order=db.prepare('SELECT * FROM orders WHERE id=?').get(c.order_id);
  if(!order) throw new Error('Order not found');
  return {c,order};
}
function out(db,id,mode,decision,reason, evidence, nextSteps=[]) {
  const result={caseId:id, mode, decision, reason, evidence, nextSteps};
  audit(db,id,'decision',{decision,reason,evidenceIds:evidence.map(e=>e.id)});
  return result;
}
export async function investigate(db, provider, id) {
  const {c,order}=getCase(db,id);
  const evid=[{id:'order',source:'merchant-order-ledger',trusted:true,data:order},
    {id:'claim',source:'customer-stated-claim',trusted:false,data:{reference:c.claimed_reference,amount:c.claimed_amount,currency:c.claimed_currency,issue:c.issue}}];
  audit(db,id,'investigation_started',{mode:provider.mode,orderId:order.id});
  const result=(decision,reason,steps=[])=>out(db,id,provider.mode,decision,reason,evid,steps);
  // Never query an arbitrary customer-supplied reference; bind to the merchant's stored order.
  if(c.claimed_reference && c.claimed_reference!==order.reference)
    return result('ESCALATE','Claim reference does not match the merchant order. Receipt alone cannot prove payment.',['Confirm the order reference with the customer.']);
  if(c.claimed_amount!==null && c.claimed_amount!==order.amount || c.claimed_currency && c.claimed_currency!==order.currency)
    return result('ESCALATE','Claim amount or currency differs from the order.',['Ask for clarification; do not mark paid.']);
  if(!safeMoney(order.amount)||!validCurrency(order.currency)) return result('ESCALATE','Order amount or currency is invalid or unsupported.');
  let p;
  try { p=await provider.verify(order.reference); }
  catch { return result('UNKNOWN','Payment verification unavailable; outcome is not known.',['Retry read-only verification later. Do not repeat a write.']); }
  if(!p) return result('UNKNOWN','No authoritative payment record was found.',['Request a trace from the payment service.']);
  evid.push({id:'payment',source:provider.mode,trusted:true,data:p});
  audit(db,id,'payment_verified',{reference:p.reference,status:p.status,amount:p.amount,currency:p.currency});
  if(p.reference!==order.reference||p.customer!==order.customer||p.currency!==order.currency||p.amount!==order.amount)
    return result('ESCALATE','Provider record does not match order ownership, reference, amount or currency.',['Reconcile manually before any action.']);
  if(p.status==='failed' || p.status==='abandoned')
    return result('PAYMENT_NOT_SUCCESSFUL','Payment provider does not report a successful payment. No fulfilment or refund authorized.',['Direct customer to provider support if their debit is unresolved.']);
  if(p.status!=='success') return result('UNKNOWN','Payment is not conclusively successful.',['Check provider status again; never claim it completed.']);
  if(order.fulfillment==='unknown') return result('ESCALATE','Payment succeeded but delivery state is not known.');
  // A refund could exist even if fulfilment is recorded; verify it independently before any decision.
  let refund;
  try { refund=await provider.findRefund(order.reference); }
  catch {
    return result('UNKNOWN','Payment succeeded, but refund outcome could not be verified.',['Read-only evidence is incomplete; no write authorized.']);
  }
  if(refund) {
    evid.push({id:'refund',source:'provider-refund-ledger',trusted:true,data:refund});
    if(refund.payment_reference!==order.reference||refund.amount!==order.amount||refund.currency!==order.currency||refund.state!=='processed')
      return result('ESCALATE','Refund record is pending, partial, failed or inconsistent in reference, amount or currency.',['Do not retry or promise a refund.']);
    return result('REFUND_CONFIRMED',provider.mode==='simulation'?'Provider ledger confirms a simulated processed refund. Bank settlement is not asserted.':'Paystack test ledger reports a processed test refund. No live bank settlement is asserted.');
  }
  if(order.fulfillment==='delivered') return result('DELIVERED','Payment and merchant delivery records agree.',['If customer contests delivery, request human review.']);
  if(order.fulfillment==='cancelled') return result('REFUND_REVIEW','Successful payment for a cancelled order; owner approval required before simulated refund.');
  if(order.fulfillment==='not_delivered') return result('FULFILMENT_REVIEW','Successful payment without delivery. Owner must choose safe fulfilment or simulated refund.');
  return result('ESCALATE','Unrecognized case.');
}
export async function approveRefund(db, provider, id, approvedBy) {
  if(provider.mode!=='simulation') throw new Error('External refunds are disabled');
  if(typeof approvedBy!=='string'||!approvedBy.trim()) throw new Error('Explicit human approval required');
  const verdict=await investigate(db,provider,id);
  if(!['REFUND_REVIEW','FULFILMENT_REVIEW'].includes(verdict.decision)) throw new Error('Refund proposal is not eligible: '+verdict.decision);
  const {order}=getCase(db,id);
  const verified=verdict.evidence.find(x=>x.id==='order'&&x.trusted)?.data;
  if(!verified||['id','reference','amount','currency','customer','fulfillment'].some(k=>verified[k]!==order[k]))throw new Error('Order changed during verification: re-investigate');
  const intentId='refund_'+createHash('sha256').update(order.reference+'|'+order.id+'|'+order.amount+'|'+order.currency).digest('hex').slice(0,24);
  return tx(db,()=>{
    const fresh=getCase(db,id).order;
    if(fresh.fulfillment!==order.fulfillment||fresh.amount!==order.amount||fresh.currency!==order.currency||fresh.reference!==order.reference||fresh.customer!==order.customer) throw new Error('Order changed: re-investigate');
    const existing=db.prepare('SELECT * FROM intents WHERE order_id=? AND reference=?').get(order.id,order.reference);
    if(existing){if(existing.amount!==order.amount||existing.currency!==order.currency)throw new Error('Existing approval amount or currency conflicts; human reconciliation required');return existing;}
    db.prepare('INSERT INTO intents(id,case_id,order_id,reference,amount,state,approved_by,currency) VALUES(?,?,?,?,?,?,?,?)')
      .run(intentId,id,order.id,order.reference,order.amount,'approved',approvedBy.trim(),order.currency);
    audit(db,id,'refund_approved',{intentId,amount:order.amount,currency:order.currency,approvedBy});
    return db.prepare('SELECT * FROM intents WHERE id=?').get(intentId);
  });
}
export async function executeRefund(db,provider,intentId) {
  if(provider.mode!=='simulation') throw new Error('External refunds are disabled');
  let i=db.prepare('SELECT * FROM intents WHERE id=?').get(intentId);
  if(!i) throw new Error('Unknown approval; no write authorized');
  const update=(state,reason,refundId=null)=>{
    const changed=db.prepare("UPDATE intents SET state=?,reason=?,provider_refund_id=? WHERE id=? AND state NOT IN ('completed','blocked')").run(state,reason,refundId,intentId).changes;
    if(changed) audit(db,i.case_id,'refund_'+state,{intentId,reason,refundId});
    return db.prepare('SELECT * FROM intents WHERE id=?').get(intentId);
  };
  if(i.state==='completed'||i.state==='blocked') return i;
  if(!validCurrency(i.currency)||!safeMoney(i.amount))return update('blocked','Approval currency or amount missing or invalid; re-investigate manually');
  // Always reconcile before attempting a change. An uncertain lookup is never treated as absence.
  let existing;
  try { existing=await provider.findRefund(i.reference); }
  catch {
    // Unknown outcome; preserve approval and do not write.
    if(i.state==='executing') return i;
    return update('unknown','Cannot read provider refund ledger');
  }
  if(existing) {
    if(existing.intent_id===i.id && existing.amount===i.amount && existing.currency===i.currency && existing.payment_reference===i.reference && existing.state==='processed')
      return update('completed','Provider confirmed the existing simulated refund',existing.id);
    return update('blocked','Existing refund conflicts with approval; manual reconciliation required');
  }
  if(i.state==='executing'||i.state==='unknown') {
    // A missing record after an uncertain result does not establish a safe retry in this MVP.
    return update('unknown','Refund outcome still unresolved; human review required before another attempt');
  }
  const {order}=getCase(db,i.case_id);
  if(!['cancelled','not_delivered'].includes(order.fulfillment)||order.id!==i.order_id||order.reference!==i.reference||order.amount!==i.amount||order.currency!==i.currency)
    return update('blocked','Order changed after approval');
  let payment;
  try {payment=await provider.verify(i.reference);} catch { return update('unknown','Cannot confirm payment before refund');}
  if(!payment||payment.status!=='success'||payment.amount!==i.amount||payment.currency!==i.currency||payment.customer!==order.customer||payment.reference!==order.reference)
    return update('blocked','Payment no longer matches approval');
  const won=tx(db,()=>{
    const fresh=getCase(db,i.case_id).order;
    if(fresh.fulfillment!==order.fulfillment||fresh.amount!==order.amount||fresh.reference!==order.reference||fresh.currency!==order.currency||fresh.customer!==order.customer) return 0;
    return db.prepare("UPDATE intents SET state='executing' WHERE id=? AND state='approved'").run(intentId).changes;
  });
  if(!won) return db.prepare('SELECT * FROM intents WHERE id=?').get(intentId);
  audit(db,i.case_id,'refund_attempt',{intentId,amount:i.amount,currency:i.currency});
  try {
    const r=await provider.refund({reference:i.reference,amount:i.amount,currency:i.currency,intentId:i.id});
    if(r.state==='processed'&&r.intent_id===i.id&&r.payment_reference===i.reference&&r.amount===i.amount&&r.currency===i.currency)
      return update('completed','Provider returned matching simulated refund',r.id);
    return update('unknown','Provider did not confirm a matching processed refund');
  } catch {
    return update('unknown','Provider response lost or rejected; reconciliation required');
  }
}
export {readAudit};
