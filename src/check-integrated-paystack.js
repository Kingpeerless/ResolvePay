import {openMerchant} from './db.js';import {PaystackTestReadOnly} from './providers.js';import {parseTestConfig,seedTestOrder,TEST_CASE_ID} from './paystack-binding.js';import {investigate} from './investigation.js';
let db;
try{const config=parseTestConfig();if(!config)throw new Error('Set PAYSTACK_TEST_REFERENCE and independent expected values locally');const provider=new PaystackTestReadOnly(config.key);db=openMerchant();seedTestOrder(db,config);
 const decision=await investigate(db,provider,TEST_CASE_ID);const payment=decision.evidence.find(e=>e.id==='payment')?.data;const refund=decision.evidence.find(e=>e.id==='refund')?.data;
 const match=!!payment&&payment.reference===config.reference&&payment.amount===config.amount&&payment.currency===config.currency&&payment.customer===config.customer;
 console.log(JSON.stringify({mode:'paystack-test-read-only',providerRecordRetrieved:!!payment,orderMatched:match,paymentStatus:payment?.status??'unknown',currency:config.currency,amountMinor:config.amount,decision:decision.decision,reason:decision.reason,refundStatus:refund?.state??'not asserted',financialWriteAuthorized:false},null,2));
 if(!payment||!match||decision.decision==='UNKNOWN'||decision.decision==='ESCALATE')process.exitCode=1;
}catch(e){console.error('Paystack integration not verified:',e.message);process.exitCode=1;}finally{db?.close();}
