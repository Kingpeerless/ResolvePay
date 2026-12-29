import { openMerchant,openProvider } from './db.js';
import { seed } from './fixtures.js';
import { SimulatedProvider } from './providers.js';
import { investigate, approveRefund, executeRefund, readAudit } from './investigation.js';
const merchant=openMerchant(), p=openProvider(); seed(merchant,p);
const provider=new SimulatedProvider(p);
for(const c of merchant.prepare('SELECT id FROM cases ORDER BY id').all()) {
  const result=await investigate(merchant,provider,c.id);
  console.log(result.caseId.padEnd(22), result.decision.padEnd(24), result.reason);
}
console.log('\n--- Fault injection: refund committed, response lost ---');
const intent=await approveRefund(merchant,provider,'cancelled-paid','demo-owner');
const first=await executeRefund(merchant,new SimulatedProvider(p,{timeoutAfterCommit:true}),intent.id);
const next=await executeRefund(merchant,provider,intent.id);
const replay=await executeRefund(merchant,provider,intent.id);
console.log({first:first.state, recovery:next.state, replay:replay.state, refundRecords:p.prepare('SELECT COUNT(*) AS n FROM refunds').get().n});
console.log('Audit:',readAudit(merchant,'cancelled-paid').map(x=>x.kind).join(' → '));
merchant.close();p.close();
