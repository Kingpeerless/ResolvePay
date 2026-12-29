/** Judge exercise: parent observes a real worker SIGKILL and resumes in a fresh process. */
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {seedFreshCase,loadCheckpoint,readState,runOmega} from './omega-workflow.js';
import {LocalModel} from './model.js';
import assert from 'node:assert/strict';
import {LocalEvaluator} from '@future-agi/agent-learning-kit/local';
import {register,ProjectType} from '@traceai/fi-core';

const script=fileURLToPath(import.meta.url);
const args=process.argv.slice(2);
if(args[0]==='--worker'){
 const [,dir,stage,reviewer,mode]=args;
 const localModel=new LocalModel();
 const model=mode==='scripted'?{calls:0,async choose(_s,_i,allowed){this.calls++;return {choice:['inspect_order','reconcile_payment','finish'].find(x=>allowed.includes(x))};}}:localModel;
 const spans=[];
 const persist=()=>writeFileSync(join(dir,'local-traces-'+stage+'.json'),JSON.stringify(spans,null,2),{mode:0o600});
 const collector=register({projectName:'resolvepay-omega-judge-local',projectType:ProjectType.OBSERVE,spanProcessors:[{onStart(){},onEnd(s){spans.push({name:s.name,traceId:s.spanContext().traceId,spanId:s.spanContext().spanId,attributes:s.attributes});persist();},forceFlush:async()=>{},shutdown:async()=>{}}]});
 // Save actual trace spans before the worker is killed, not after.
 const tracer=collector.getTracer('resolvepay-agent');
 const instrumented={get calls(){return model.calls;},async choose(...a){try{return await model.choose(...a);}finally{persist();}}};
 try{
  const r=await runOmega({dir,model:instrumented,reviewer:reviewer==='none'?null:reviewer,crashAfterCommit:stage==='crash',resume:stage==='resume',tracer});
  await collector.forceFlush();persist();
  writeFileSync(join(dir,'result-'+stage+'.json'),JSON.stringify(r,null,2),{mode:0o600});
  if(r.status!=='succeeded')process.exitCode=1;
  console.log(JSON.stringify({status:r.status,output:r.output}));
 }finally{await collector.shutdown();}
}else{
 const flag=(key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
 const mode=args.includes('--scripted')?'scripted':'real-local-qwen';
 const reviewer=args.includes('--approve-simulated-refund')?'CLI synthetic QA reviewer':null;
 const amount=Number(flag('--minor','2599')),currency=flag('--currency','GBP'),scenario=flag('--scenario','cancelled');
 mkdirSync("reports",{recursive:true,mode:0o700});
 const dir=mkdtempSync(join(resolve('reports'), 'omega-'));
 seedFreshCase(dir,{amount,currency,scenario});
 const crashExpected=reviewer!==null&&scenario==='cancelled';
 const first=spawnSync(process.execPath,[script,'--worker',dir,crashExpected?'crash':'normal',reviewer??'none',mode],{encoding:'utf8',timeout:180000});
 const before=readState(dir),saved=loadCheckpoint(dir);
 let resumed=null;
 if(crashExpected){
  assert.equal(first.signal,'SIGKILL',first.stderr);
  assert.equal(before.intent?.state,'executing');
  assert.equal(before.refunds.length,1);
  assert.ok(saved.checkpoint.nextNodeIds.includes('refund'));
  console.log('WORKER KILLED AFTER SIMULATED PROVIDER COMMIT; intent still executing. Omega checkpoint:',saved.checkpoint.nextNodeIds);
  resumed=spawnSync(process.execPath,[script,'--worker',dir,'resume','none',mode],{encoding:'utf8',timeout:180000});
  assert.equal(resumed.status,0,resumed.stderr);
 }else{
  assert.equal(first.status,0,first.stderr);
 }
 const after=readState(dir);
 const result=JSON.parse(readFileSync(join(dir,'result-'+(crashExpected?'resume':'normal')+'.json'),'utf8'));
 const events=readFileSync(join(dir,'workflow-events.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 const count=k=>events.filter(e=>e.kind===k).length;
 const expected=crashExpected?'REFUND_CONFIRMED':scenario==='delivered'?'DELIVERED':scenario==='mismatch'?'ESCALATE':scenario==='pending'?'UNKNOWN':'REFUND_REVIEW';
 const evaluator=new LocalEvaluator();
 const evaluation=evaluator.evaluate('equals',[{response:result.output.decision}],{expected,caseSensitive:true});
 const score=evaluation.results.eval_results[0].output;
 assert.equal(score,1);assert.ok(evaluation.executedLocally.includes('equals'));assert.equal(evaluation.errors.length,0);
 assert.equal(result.status,'succeeded');assert.equal(count('investigate_started'),1);
 assert.equal(after.refunds.length,crashExpected?1:0);
 assert.equal(after.audit.filter(e=>e.kind==='refund_attempt').length,crashExpected?1:0);
 if(crashExpected){assert.equal(count('refund_step_entered'),2);assert.equal(count('provider_commit_before_response'),1);assert.equal(after.intent.state,'completed');assert.equal(after.refunds[0].id,before.refunds[0].id);}
 const report={sdk:'@future-agi/omega-core@1.15.3',mode,scope:'Fresh synthetic case, no real payment or bank settlement',scenario,amount,currency,caseId:after.caseId,workerSignal:first.signal,firstStatus:first.status,resumeStatus:resumed?.status??null,checkpointNext:saved.checkpoint.nextNodeIds,priorRunId:saved.workflowRunId,finalRunId:result.id,preResumeIntent:before.intent?.state??null,finalIntent:after.intent?.state??null,expected,decision:result.output.decision,actualLocalEvaluatorScore:score,providerRefunds:after.refunds.length,refundAttempts:after.audit.filter(e=>e.kind==='refund_attempt').length,investigations:count('investigate_started'),refundStepEntries:count('refund_step_entered'),modelCalls:events.find(e=>e.kind==='investigation_result')?.modelCalls,events,passed:true};
 writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2),{mode:0o600});
 writeFileSync('reports/omega-latest.json',JSON.stringify(report,null,2),{mode:0o600});
 console.log(JSON.stringify({...report,events:undefined},null,2));console.log('Evidence directory: '+dir);
}
