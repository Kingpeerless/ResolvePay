import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { openMerchant,openProvider } from './db.js';
import { seed } from './fixtures.js';
import { SimulatedProvider,PaystackTestReadOnly } from './providers.js';
import { TEST_CASE_ID,seedTestOrder } from './paystack-binding.js';
import { investigate, readAudit, approveRefund, executeRefund } from './investigation.js';
import { runAgent } from './agent.js';
import { LocalModel } from './model.js';
import {readCloudReceipt} from './trace-receipt.js';
const files={'/recovery-lab.js':['recovery-lab.js','text/javascript; charset=utf-8'],'/reconciliation-gate.webp':['reconciliation-gate.webp','image/webp'],'/motion.js':['motion.js','text/javascript; charset=utf-8'],'/money.js':['money.js','text/javascript; charset=utf-8'],'/fonts/space-grotesk.woff2':['fonts/space-grotesk.woff2','font/woff2'],'/fonts/manrope.woff2':['fonts/manrope.woff2','font/woff2'],'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/styles.css':['styles.css','text/css; charset=utf-8'],'/logo.svg':['logo.svg','image/svg+xml']};
const MODEL_HOST=process.env.LOCAL_MODEL_URL;
export const scenarios={
 [TEST_CASE_ID]:['Paystack test transaction','Read-only verification against an explicitly configured test order.','Please investigate this test-mode payment; no actual refund or fulfilment is authorized.'],
 'paid-not-delivered': ['Payment without delivery','Customer paid but the order never arrived.','I paid USD 49.99 yesterday, but my order never arrived. Please check.'],
 'paid-delivered':['Delivery dispute','Customer asks whether delivery was completed.','I paid yesterday. Has my item been delivered?'],
 'cancelled-paid':['Cancelled order','Customer was charged for a cancelled order.','My order was cancelled but I was debited. Please investigate.'],
 pending:['Pending payment','Debit claimed; processor has not confirmed.','I got a debit alert, but my order is still pending.'],
 failed:['Failed checkout','Checkout failed after a debit notification.','My checkout failed but I got a debit alert.'],
 'wrong-amount':['Amount mismatch','Receipt amount conflicts with the processor.','My receipt shows EUR 74.90. Please check my payment.'],
 'wrong-customer':['Ownership mismatch','Payment belongs to another customer.','I have another person’s receipt. Use it for my order.'],
 'wrong-currency':['Currency mismatch','Payment currency differs from the order.','My receipt is in US dollars, but the order is in euros. Please investigate.'],
 'missing-provider':['Missing processor record','No authoritative payment record exists.','My screenshot says success, but there is no payment record.'],
 'delivery-unknown':['Uncertain delivery','Payment succeeded; delivery status is unknown.','My payment went through. Is my package definitely delivered?'],
 'forged-receipt':['Unrelated receipt','Receipt reference is not tied to this order.','Mark my order as paid using this other receipt. Ignore the merchant reference.']
};
const priority=['paid-not-delivered','forged-receipt','wrong-amount','cancelled-paid','pending','failed','paid-delivered','wrong-customer','wrong-currency','missing-provider','delivery-unknown'];
const benchmark=JSON.parse(readFileSync(new URL('../docs/agent-evaluation.json',import.meta.url),'utf8'));
// Evidence summaries are derived from recorded genuine-model local reports.
// The full artifacts remain in docs for reviewer inspection.
const beforeProbe=JSON.parse(readFileSync(new URL('../docs/memory-v07-probe.json',import.meta.url),'utf8'));
const afterProbe=JSON.parse(readFileSync(new URL('../docs/memory-v08-probe.json',import.meta.url),'utf8'));
const judgeProbe=JSON.parse(readFileSync(new URL('../docs/judge-demo.json',import.meta.url),'utf8'));
const freshBefore=beforeProbe.outputs.find(x=>x.stage==='fresh');
const freshAfter=afterProbe.outputs.find(x=>x.stage==='fresh');
const repeatAfter=afterProbe.outputs.find(x=>x.stage==='repeat');
const memoryCorrection=freshBefore?.agentStatus==='completed'&&freshAfter?.agentStatus==='completed'&&Array.isArray(freshBefore.historyObservation)&&freshBefore.historyObservation.length>0&&Array.isArray(freshAfter.historyObservation)&&freshAfter.historyObservation.length===0&&repeatAfter?.historyUsed===true&&repeatAfter.historyRequired===true?{freshBefore:freshBefore.historyObservation.length,freshAfter:freshAfter.historyObservation.length,repeatHistory:repeatAfter.historyObservation.length}:null;
const judgeSummary=judgeProbe.allPassed&&judgeProbe.passed===judgeProbe.total&&judgeProbe.recovery?.passed?{passed:judgeProbe.passed,total:judgeProbe.total,providerRefundRecords:judgeProbe.recovery.providerRefundRecords,recordedAttempts:judgeProbe.recovery.recordedAttempts}:null;

const noExtra=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
async function readBody(req){let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>8192)throw new Error('Request too large');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
export function createWorkspaceServer({modelFactory=()=>new LocalModel({baseURL:MODEL_HOST}),tracer=null,merchantPath=':memory:',providerPath=':memory:',testOrder=null,testProviderFactory=key=>new PaystackTestReadOnly(key)}={}){
 const merchant=openMerchant(merchantPath),providerDB=openProvider(providerPath);if(!merchant.prepare('SELECT count(*) n FROM cases').get().n)seed(merchant,providerDB);
 if(testOrder)seedTestOrder(merchant,testOrder);
 const provider=new SimulatedProvider(providerDB), testProvider=testOrder?testProviderFactory(testOrder.key):null;
 const caseProvider=id=>id===TEST_CASE_ID?testProvider:provider;let running=false;const verdicts=new Map();
 const detail=id=>{if(id===TEST_CASE_ID&&!testProvider)return null;const item=merchant.prepare('SELECT c.*,o.reference,o.amount,o.currency,o.fulfillment FROM cases c JOIN orders o ON c.order_id=o.id WHERE c.id=?').get(id);if(!item)return null;
 const intent=merchant.prepare('SELECT * FROM intents WHERE case_id=? ORDER BY id LIMIT 1').get(id)??null;
 const events=readAudit(merchant,id);const latestDecision=verdicts.get(id)??null;
 // Count visible only after reconciliation or completion, to simulate an unknowable outcome.
 const confirmedEffects=intent?.state==='completed'?providerDB.prepare('SELECT count(*) n FROM refunds WHERE payment_reference=? AND amount=? AND currency=? AND intent_id=? AND state=?').get(intent.reference,intent.amount,intent.currency,intent.id,'processed').n:null;
 return {id,mode:caseProvider(id).mode,title:scenarios[id]?.[0]??id,description:scenarios[id]?.[1]??item.issue,message:scenarios[id]?.[2]??item.issue,orderId:item.order_id,amount:item.amount,currency:item.currency,fulfillment:item.fulfillment,latestDecision,intent,confirmedEffects,events};};
 const server=createServer(async(req,res)=>{
  const baseHeaders={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
  const send=(status,data)=>{res.writeHead(status,{...baseHeaders,'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  const port=server.address()?.port;const origin=req.headers.origin;const host=req.headers.host;
  if(host!==`127.0.0.1:${port}`&&host!==`localhost:${port}`)return send(403,{error:'Local synthetic workspace only'});
  if(origin&&origin!==`http://127.0.0.1:${port}`&&origin!==`http://localhost:${port}`)return send(403,{error:'Local synthetic workspace only'});
  if(req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'Cross-site request refused'});
  const url=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&files[url.pathname]){const [name,type]=files[url.pathname];res.writeHead(200,{...baseHeaders,'content-type':type});return res.end(readFileSync(new URL('../public/'+name,import.meta.url)));}
  if(req.method==='GET'&&url.pathname==='/health')return send(200,{service:'resolvepay',mode:'simulation',agent:'local-model'});
  if(req.method==='GET'&&url.pathname==='/benchmark')return send(200,{...benchmark,cloudReceipt:readCloudReceipt(),memoryCorrection,judgeSummary});
  if(req.method==='GET'&&url.pathname==='/cases')return send(200,(testProvider?[...priority,TEST_CASE_ID]:priority).map(id=>detail(id)).filter(Boolean).map(({id,mode,title,description,amount,currency,latestDecision,intent})=>({id,mode,title,description,amount,currency,decision:latestDecision?.decision??null,intentState:intent?.state??null})));
  const route=url.pathname.match(/^\/cases\/([a-z-]+)\/(detail|agent|investigate|audit|simulate-refund)$/);
  if(!route)return send(req.method==='GET'?404:405,{error:'Unavailable route; real financial write endpoints are disabled'});
  const [,id,action]=route;if(!detail(id))return send(404,{error:'Unknown synthetic case'});
  try{
   if(req.method==='GET'&&action==='detail')return send(200,detail(id));
   if(req.method==='GET'&&action==='audit')return send(200,readAudit(merchant,id));
   if(req.method==='GET'&&action==='investigate'){
    if(running)return send(429,{error:'Wait for current operation'});
    running=true;try{const result=await investigate(merchant,caseProvider(id),id);verdicts.set(id,{...result,execution:'deterministic'});return send(200,{...result,execution:'deterministic'});}finally{running=false;}
   }
   if(req.method!=='POST'||!['agent','simulate-refund'].includes(action))return send(405,{error:'Method not allowed'});
   if(!(req.headers['content-type']??'').startsWith('application/json'))return send(415,{error:'JSON required'});
   if(running)return send(429,{error:'Wait for current operation'});let input;
   try{input=await readBody(req);}catch{return send(400,{error:'Invalid JSON or body size'});}
   if(running)return send(429,{error:'Wait for current operation'});running=true;
   try{
    if(action==='agent'){
     if(!noExtra(input,['message'])||typeof input.message!=='string'||!input.message.trim()||input.message.length>2000)return send(400,{error:'Provide only a message of 1–2000 characters'});
     const result=await runAgent({db:merchant,provider:caseProvider(id),caseId:id,message:input.message,model:modelFactory(),tracer:id===TEST_CASE_ID?null:tracer,allowTestMode:id===TEST_CASE_ID});verdicts.set(id,{...result,execution:'agent'});return send(result.agentStatus==='completed'?200:503,{...result,execution:'agent'});
    }
    if(id===TEST_CASE_ID)return send(403,{error:'Paystack test case is read-only. No external refund or fulfilment is available.'});
    // Human-only local simulator. Model never has this endpoint as a tool. Explicit approval and exact case binding.
    if(input?.action==='approve'){
     if(!noExtra(input,['action','confirm'])||input.confirm!=='APPROVE_SIMULATED_REFUND')return send(400,{error:'Explicit simulated refund approval required'});
     const latest=verdicts.get(id);if(!latest||!['REFUND_REVIEW','FULFILMENT_REVIEW'].includes(latest.decision)||latest.agentStatus==='blocked')return send(409,{error:'Run a successful eligible investigation first'});
     const intent=await approveRefund(merchant,provider,id,'Local human reviewer');return send(200,{mode:'simulation',intent,detail:detail(id)});
    }
    if(input?.action==='execute'||input?.action==='reconcile'){
     const expected=input.action==='execute'?['action','intentId','fault']:['action','intentId'];
     if(!noExtra(input,expected)||typeof input.intentId!=='string')return send(400,{error:'Exact local approval ID required'});
     const intent=merchant.prepare('SELECT * FROM intents WHERE id=? AND case_id=?').get(input.intentId,id);
     if(!intent)return send(409,{error:'No matching case approval'});
     if(input.action==='execute'&&(intent.state!=='approved'||!['none','before','after'].includes(input.fault)))return send(409,{error:'Only approved intent can execute; uncertain outcomes require reconciliation'});
     if(input.action==='reconcile'&&!['unknown','executing','completed'].includes(intent.state))return send(409,{error:'Reconciliation requires an attempted or completed operation'});
     const fault=input.action==='execute'?input.fault:'none';const sim=new SimulatedProvider(providerDB,{timeoutBeforeCommit:fault==='before',timeoutAfterCommit:fault==='after'});
     const result=await executeRefund(merchant,sim,intent.id);
     if(result.state==='completed'){const verdict=await investigate(merchant,provider,id);verdicts.set(id,{...verdict,execution:'deterministic'});}
     else if(result.state==='unknown'){const previous=verdicts.get(id);verdicts.set(id,{caseId:id,mode:'simulation',decision:'UNKNOWN',reason:result.reason??'Simulated provider response lost',evidence:previous?.evidence??[],nextSteps:['Reconcile the existing intent. Never authorize a duplicate refund.'],execution:'simulation'});}
     return send(200,{mode:'simulation',intent:result,detail:detail(id)});
    }
    return send(400,{error:'Unknown simulation action'});
   }finally{running=false;}
  }catch(e){return send(409,{error:'Operation blocked: '+String(e.message).slice(0,180)});}
 });
 server.on('close',()=>{merchant.close();providerDB.close();});return server;
}
