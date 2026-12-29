import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {seedFreshCase,runOmega,readState,loadCheckpoint} from '../src/omega-workflow.js';
const scripted=()=>({async choose(_s,_i,allowed){return {choice:['inspect_order','reconcile_payment','finish'].find(x=>allowed.includes(x))};}});
function fresh(t,options){const dir=mkdtempSync(join(tmpdir(),'resolvepay-omega-test-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));seedFreshCase(dir,options);return dir;}
for(const [scenario,reviewer,decision] of [['cancelled',null,'REFUND_REVIEW'],['mismatch','QA reviewer','ESCALATE'],['pending','QA reviewer','UNKNOWN'],['delivered','QA reviewer','DELIVERED']]){
 test('Omega fails closed for '+scenario+'; reviewer='+String(!!reviewer),async t=>{
  const dir=fresh(t,{scenario,amount:1947,currency:'EUR'});
  const result=await runOmega({dir,model:scripted(),reviewer});
  assert.equal(result.status,'succeeded');
  assert.equal(result.output.decision,decision);
  assert.equal(readState(dir).refunds.length,0);
  assert.equal(readState(dir).intent,null);
  assert.equal(loadCheckpoint(dir).checkpoint.phase,'finished');
 });
}
test('Omega real SIGKILL after simulated commit, new process resumes with exactly one write',async t=>{
 const dir=fresh(t,{amount:8243,currency:'USD'});
 const child=spawnSync(process.execPath,['src/omega-demo.js','--worker',dir,'crash','Scripted synthetic QA reviewer','scripted'],{encoding:'utf8',timeout:30000});
 assert.equal(child.signal,'SIGKILL',child.stderr);
 const before=readState(dir);const checkpoint=loadCheckpoint(dir);
 assert.equal(before.refunds.length,1);
 assert.equal(before.intent.state,'executing');
 assert.deepEqual(checkpoint.checkpoint.nextNodeIds,['refund']);
 const resume=spawnSync(process.execPath,['src/omega-demo.js','--worker',dir,'resume','none','scripted'],{encoding:'utf8',timeout:30000});
 assert.equal(resume.status,0,resume.stderr);
 const after=readState(dir);
 assert.equal(after.intent.state,'completed');
 assert.equal(after.refunds.length,1);
 assert.equal(after.refunds[0].id,before.refunds[0].id);
 assert.equal(after.audit.filter(e=>e.kind==='refund_attempt').length,1);
 const events=readFileSync(join(dir,'workflow-events.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 assert.equal(events.filter(e=>e.kind==='investigate_started').length,1);
 assert.equal(events.filter(e=>e.kind==='human_approval_recorded').length,1);
 assert.equal(events.filter(e=>e.kind==='refund_step_entered').length,2);
 assert.equal(events.filter(e=>e.kind==='provider_commit_before_response').length,1);
 const result=JSON.parse(readFileSync(join(dir,'result-resume.json'),'utf8'));
 assert.equal(result.output.decision,'REFUND_CONFIRMED');
 assert.notEqual(checkpoint.workflowRunId,result.id);
 await assert.rejects(runOmega({dir,model:scripted()}),/Existing checkpoint/);
});
