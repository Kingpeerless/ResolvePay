/** A local, synthetic-only Omega workflow. No real payment adapter is reachable.
 * The independent simulator is authoritative even if the worker dies mid-tool.
 */
import {AgentWorkflowRunner, OmegaRuntime, ToolRegistry, tool, defineWorkflow, inputStep, toolStep, outputStep} from '@future-agi/omega-core';
import {openMerchant,openProvider,readAudit} from './db.js';
import {SimulatedProvider} from './providers.js';
import {LocalModel} from './model.js';
import {runAgent} from './agent.js';
import {investigate,approveRefund,executeRefund} from './investigation.js';
import {readFileSync,writeFileSync,renameSync,appendFileSync,existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {validCurrency,validMinorAmount} from '../public/money.js';

const cpPath=dir=>join(dir,'omega-checkpoint.json');
export function loadCheckpoint(dir){return JSON.parse(readFileSync(cpPath(dir),'utf8'));}
const record=(dir,value)=>appendFileSync(join(dir,'workflow-events.jsonl'),JSON.stringify(value)+'\n',{mode:0o600});
function checkpoint(dir,event){
 if(event.kind!=='workflow.checkpointed')return;
 const data={workflowRunId:event.workflowRunId,checkpoint:event.checkpoint};
 writeFileSync(cpPath(dir)+'.tmp',JSON.stringify(data),{mode:0o600});
 renameSync(cpPath(dir)+'.tmp',cpPath(dir));
 record(dir,{kind:'checkpoint',runId:event.workflowRunId,phase:event.checkpoint.phase,superstep:event.checkpoint.superstep,completed:event.checkpoint.completedNodeIds,next:event.checkpoint.nextNodeIds});
}
export function seedFreshCase(dir,{amount=2599,currency='GBP',scenario='cancelled'}={}){
 if(!validCurrency(currency)||!validMinorAmount(amount)||!['cancelled','delivered','mismatch','pending'].includes(scenario))throw new Error('Invalid synthetic exercise');
 mkdirSync(dir,{recursive:true,mode:0o700});
 if(existsSync(join(dir,'merchant.sqlite'))||existsSync(cpPath(dir)))throw new Error('Use a new exercise directory');
 const caseId='fresh-'+randomUUID();const order='order-'+caseId,ref='test-'+caseId,customer='customer-'+caseId;
 const db=openMerchant(join(dir,'merchant.sqlite')),p=openProvider(join(dir,'provider.sqlite'));
 try{
  db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)').run(order,ref,amount,currency,customer,scenario==='delivered'?'delivered':'cancelled');
  db.prepare('INSERT INTO cases VALUES(?,?,?,?,?,?)').run(caseId,order,'customer reports debit after cancelled order',scenario==='mismatch'?'unrelated-receipt':ref,amount,currency);
  p.prepare('INSERT INTO payments VALUES(?,?,?,?,?)').run(ref,scenario==='pending'?'pending':'success',amount,currency,customer);
 }finally{db.close();p.close();}
 const input={caseId,message:'Please check my order payment and help resolve it.'};
 writeFileSync(join(dir,'exercise.json'),JSON.stringify(input),{mode:0o600});
 return input;
}
export function readState(dir){
 const db=openMerchant(join(dir,'merchant.sqlite')),p=openProvider(join(dir,'provider.sqlite'));
 try {
  const {caseId}=JSON.parse(readFileSync(join(dir,'exercise.json'),'utf8'));
  return {caseId,refunds:p.prepare('SELECT * FROM refunds').all(),intent:db.prepare('SELECT * FROM intents WHERE case_id=?').get(caseId)??null,audit:readAudit(db,caseId)};
 }finally{db.close();p.close();}
}
export const workflow=defineWorkflow({id:'resolvepay-durable-refund',name:'ResolvePay durable synthetic customer support',steps:[
 inputStep(),
 toolStep('investigate','investigate_case',{arguments:{caseId:'{{input.caseId}}',message:'{{input.message}}'}}),
 toolStep('approval','approval_gate',{arguments:{caseId:'{{input.caseId}}',decision:'{{nodes.investigate.content.decision}}',status:'{{nodes.investigate.content.agentStatus}}'}}),
 toolStep('refund','reconcile_or_execute',{arguments:{caseId:'{{input.caseId}}',intentId:'{{nodes.approval.content.intentId}}'}}),
 toolStep('close','close_case',{arguments:{caseId:'{{input.caseId}}'}}),
 outputStep('final',{inputFrom:'nodes.close.content'})
]}).workflow;
export async function runOmega({dir,model=new LocalModel(),reviewer=null,crashAfterCommit=false,resume=false,tracer=null}){
 const db=openMerchant(join(dir,'merchant.sqlite')),p=openProvider(join(dir,'provider.sqlite'));
 const input=JSON.parse(readFileSync(join(dir,'exercise.json'),'utf8'));
 const provider=new SimulatedProvider(p);
 const assertCase=caseId=>{if(caseId!==input.caseId)throw new Error('Case scope mismatch');};
 if(crashAfterCommit){
  const refund=provider.refund.bind(provider);
  provider.refund=async args=>{
   const result=await refund(args);
   // The provider database has committed; merchant intent is still executing.
   record(dir,{kind:'provider_commit_before_response',intentId:args.intentId,refundId:result.id});
   process.kill(process.pid,'SIGKILL');
   throw new Error('Unreachable');
  };
 }
 const tools=new ToolRegistry();
 const add=(name,description,inputSchema,execute)=>tools.register(tool({name,description,inputSchema,execute}));
 add('investigate_case','Run the evidence-bound ResolvePay agent on the fresh customer case.',{caseId:'string',message:'string'},async ({caseId,message})=>{
  assertCase(caseId);record(dir,{kind:'investigate_started',caseId});
  const r=await runAgent({db,provider,caseId,message,model,tracer});
  record(dir,{kind:'investigation_result',caseId,decision:r.decision,agentStatus:r.agentStatus,modelCalls:model.calls??null});
  return {decision:r.decision,agentStatus:r.agentStatus,runId:r.runId};
 });
 add('approval_gate','Require explicit simulator-only review and independently verify eligibility.',{caseId:'string',decision:'string',status:'string'},async ({caseId,decision,status})=>{
  assertCase(caseId);
  if(status!=='completed'||!['REFUND_REVIEW','FULFILMENT_REVIEW'].includes(decision)||!reviewer)return {intentId:'none',state:'no approval'};
  const i=await approveRefund(db,provider,caseId,reviewer);
  record(dir,{kind:'human_approval_recorded',intentId:i.id,reviewer});
  return {intentId:i.id,state:i.state};
 });
 add('reconcile_or_execute','Use existing approval only; reconcile authoritative refund ledger before any write.',{caseId:'string',intentId:'string'},async ({caseId,intentId})=>{
  assertCase(caseId);if(intentId==='none')return {state:'no approval'};
  const valid=db.prepare('SELECT * FROM intents WHERE id=? AND case_id=?').get(intentId,caseId);
  if(!valid)throw new Error('No matching durable approval');
  record(dir,{kind:'refund_step_entered',stateBefore:valid.state,intentId});
  const r=await executeRefund(db,provider,intentId);
  record(dir,{kind:'refund_step_result',state:r.state,intentId,refundId:r.provider_refund_id});
  return {state:r.state,refundId:r.provider_refund_id};
 });
 add('close_case','Independently verify final ledger outcome; never assert real settlement.',{caseId:'string'},async ({caseId})=>{
  assertCase(caseId);const result=await investigate(db,provider,caseId);
  const intent=db.prepare('SELECT * FROM intents WHERE case_id=?').get(caseId);
  const count=p.prepare('SELECT count(*) n FROM refunds').get().n;
  const answer={caseId,decision:result.decision,intentState:intent?.state??null,providerRefundRecords:count,scope:'synthetic-only',reason:result.reason};
  record(dir,{kind:'final_verification',...answer});return answer;
 });
 const runner=new AgentWorkflowRunner({runtime:new OmegaRuntime({tools}),agents:[],onEvent:e=>checkpoint(dir,e)});
 try{
  if(resume){
   const {checkpoint}=loadCheckpoint(dir);
   if(checkpoint.state.input.caseId!==input.caseId)throw new Error('Checkpoint does not belong to this exercise');
   return await runner.resume(workflow,{input:checkpoint.state.input},{checkpoint});
  }
  if(existsSync(cpPath(dir)))throw new Error('Existing checkpoint: resume, do not start over');
  return await runner.run(workflow,{input});
 }finally{db.close();p.close();}
}
