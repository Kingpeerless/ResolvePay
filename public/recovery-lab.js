// Recorded local Omega evidence, not a new runtime operation.
import {formatMoney} from "./money.js";
const record={"sdk":"@future-agi/omega-core@1.15.3","mode":"real-local-qwen","scope":"Fresh synthetic case, no real payment or bank settlement","scenario":"cancelled","amount":71342,"currency":"NGN","caseId":"fresh-81f277a4-b0bf-4c2a-bf5d-454392a25d60","workerSignal":"SIGKILL","checkpointNext":["refund"],"priorRunId":"workflow_run_d6da9ccb-ca09-4df7-811e-2f1b98c6d619","finalRunId":"workflow_run_58bc3910-b64d-4d3e-a033-3f63e2ab1bf4","preResumeIntent":"executing","finalIntent":"completed","decision":"REFUND_CONFIRMED","actualLocalEvaluatorScore":1,"providerRefunds":1,"refundAttempts":1,"investigations":1,"refundStepEntries":2,"modelCalls":4,"passed":true,"events":[{"kind":"checkpoint","runId":"workflow_run_d6da9ccb-ca09-4df7-811e-2f1b98c6d619","phase":"after_superstep","superstep":0,"completed":["input"],"next":["investigate"]},{"kind":"investigate_started","caseId":"fresh-81f277a4-b0bf-4c2a-bf5d-454392a25d60"},{"kind":"investigation_result","caseId":"fresh-81f277a4-b0bf-4c2a-bf5d-454392a25d60","decision":"REFUND_REVIEW","agentStatus":"completed","modelCalls":4},{"kind":"checkpoint","runId":"workflow_run_d6da9ccb-ca09-4df7-811e-2f1b98c6d619","phase":"after_superstep","superstep":1,"completed":["input","investigate"],"next":["approval"]},{"kind":"human_approval_recorded","intentId":"refund_311b274daefb5c3e43218a2d","reviewer":"CLI synthetic QA reviewer"},{"kind":"checkpoint","runId":"workflow_run_d6da9ccb-ca09-4df7-811e-2f1b98c6d619","phase":"after_superstep","superstep":2,"completed":["input","investigate","approval"],"next":["refund"]},{"kind":"refund_step_entered","stateBefore":"approved","intentId":"refund_311b274daefb5c3e43218a2d"},{"kind":"provider_commit_before_response","intentId":"refund_311b274daefb5c3e43218a2d","refundId":"sim_cafc3af5aa916a4a9048"},{"kind":"refund_step_entered","stateBefore":"executing","intentId":"refund_311b274daefb5c3e43218a2d"},{"kind":"refund_step_result","state":"completed","intentId":"refund_311b274daefb5c3e43218a2d","refundId":"sim_cafc3af5aa916a4a9048"},{"kind":"checkpoint","runId":"workflow_run_58bc3910-b64d-4d3e-a033-3f63e2ab1bf4","phase":"after_superstep","superstep":3,"completed":["input","investigate","approval","refund"],"next":["close"]},{"kind":"final_verification","caseId":"fresh-81f277a4-b0bf-4c2a-bf5d-454392a25d60","decision":"REFUND_CONFIRMED","intentState":"completed","providerRefundRecords":1,"scope":"synthetic-only","reason":"Provider ledger confirms a simulated processed refund. Bank settlement is not asserted."},{"kind":"checkpoint","runId":"workflow_run_58bc3910-b64d-4d3e-a033-3f63e2ab1bf4","phase":"after_superstep","superstep":4,"completed":["input","investigate","approval","refund","close"],"next":["final"]},{"kind":"checkpoint","runId":"workflow_run_58bc3910-b64d-4d3e-a033-3f63e2ab1bf4","phase":"after_superstep","superstep":5,"completed":["input","investigate","approval","refund","close","final"],"next":[]},{"kind":"checkpoint","runId":"workflow_run_58bc3910-b64d-4d3e-a033-3f63e2ab1bf4","phase":"finished","superstep":5,"completed":["input","investigate","approval","refund","close","final"],"next":[]}]};
const $=id=>document.getElementById(id);
const consoleEl=$('lab-console'),btn=$('lab-primary'),reset=$('lab-reset');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const compact=id=>String(id).replace('workflow_run_','').slice(0,8);
const commit=record.events.find(x=>x.kind==='provider_commit_before_response');
const approval=record.events.find(x=>x.kind==='human_approval_recorded');
const preCheckpoint=record.events.find(x=>x.kind==='checkpoint'&&x.next.includes('refund'));
const result=record.events.find(x=>x.kind==='refund_step_result');
const verified=record.events.find(x=>x.kind==='final_verification');
const logRows=[
 {stage:1,label:'Input checkpoint persisted',detail:'Next: investigate'},
 {stage:1,label:'Local model investigation completed',detail:record.modelCalls+' recorded model calls · refund review'},
 {stage:2,label:'Human approval recorded',detail:approval.intentId},
 {stage:2,label:'Omega checkpoint saved',detail:'Next: '+preCheckpoint.next.join(', ')},
 {stage:3,label:'Refund step entered',detail:'Existing state: approved'},
 {stage:3,label:'Provider committed before response',detail:commit.refundId},
 {stage:4,label:'Original worker interrupted',detail:record.workerSignal+' · merchant intent '+record.preResumeIntent},
 {stage:5,label:'Replacement worker resumed',detail:'Run '+compact(record.finalRunId)+' · state '+record.preResumeIntent},
 {stage:6,label:'Existing provider refund reconciled',detail:result.refundId},
 {stage:6,label:'Final verification recorded',detail:verified.providerRefundRecords+' simulated provider refund record · no settlement asserted'}
];
const stages=[
 {session:'Replay ready',label:'Playback ready',title:'Start the recorded investigation.',copy:"We'll pause at the provider commit, before the worker receives a response.",button:'Begin recorded run',a:'Standby',ad:'Original process',b:'Standby',bd:'Replacement process',cp:'Waiting',cd:'Saved independently of worker',intent:'Not started'},
 {session:'Replaying investigation',label:'Stage 01 / 05',title:'Investigate the cancelled order.',copy:'The recorded local model inspected the case and recommended refund review. No financial action is taken by the model.',button:'Replaying…',a:'Investigating',ad:'Run '+compact(record.priorRunId),b:'Standby',bd:'Replacement process',cp:'Input saved',cd:'Next: investigate',intent:'Review needed'},
 {session:'Approval recorded',label:'Stage 02 / 05',title:'Human approval, then a durable checkpoint.',copy:'The recorded reviewer approved the synthetic refund. Omega persisted the next step: refund.',button:'Replaying…',a:'Approved',ad:'Run '+compact(record.priorRunId),b:'Standby',bd:'Replacement process',cp:'Saved',cd:'Next: refund',intent:'Approved'},
 {session:'Commit boundary',label:'Stage 03 / 05 · paused',title:'The provider commits. The reply has not arrived.',copy:'Exactly one simulated refund now exists in the provider ledger. The worker has not completed the refund step. Replay the recorded interruption.',button:'Replay worker crash',a:'Awaiting response',ad:'Run '+compact(record.priorRunId),b:'Standby',bd:'Replacement process',cp:'Saved',cd:'Next: refund',intent:'Executing'},
 {session:'Worker interrupted',label:'Stage 04 / 05 · paused',title:'The worker is gone. The checkpoint remains.',copy:'The real local test killed Worker A with SIGKILL before the provider response returned. The merchant intent is still executing, so a blind retry would be unsafe.',button:'Resume from checkpoint',a:'SIGKILL',ad:'Original process stopped',b:'Ready to resume',bd:'Replacement process',cp:'Preserved',cd:'Next: refund',intent:'Executing'},
 {session:'Recovery underway',label:'Stage 05 / 05',title:'A fresh worker reads the existing provider record.',copy:'Omega resumes the saved refund step in a new process. The reconciliation path checks the same intent instead of creating another refund.',button:'Resuming…',a:'Stopped',ad:'Original process',b:'Resuming',bd:'Run '+compact(record.finalRunId),cp:'Restored',cd:'Next: refund',intent:'Executing'},
 {session:'Recovered successfully',label:'Recorded proof complete',title:'Two refund-step entries. Only one provider record.',copy:'The replacement worker confirms the existing simulated refund and closes the workflow. No duplicate provider refund, no bank settlement asserted.',button:'Replay from start',a:'Stopped',ad:'Original process',b:'Completed',bd:'Run '+compact(record.finalRunId),cp:'Finished',cd:'Workflow closed',intent:'Completed'}
];
let stage=0,timers=[],running=false;
function cancel(){timers.forEach(clearTimeout);timers=[];running=false;}
function render(n){
 stage=n;const s=stages[n];consoleEl.dataset.phase=String(n);
 for(const [id,txt] of Object.entries({'lab-session':s.session,'lab-stage-label':s.label,'lab-stage-title':s.title,'lab-stage-copy':s.copy,'lab-a-state':s.a,'lab-a-detail':s.ad,'lab-b-state':s.b,'lab-b-detail':s.bd,'lab-checkpoint-state':s.cp,'lab-checkpoint-detail':s.cd,'lab-intent':s.intent,'lab-effect':n>=3?record.providerRefunds:0,'lab-attempts':n>=3?record.refundAttempts:0,'lab-entries':n>=5?record.refundStepEntries:n>=3?1:0,'lab-calls':n>=1?record.modelCalls:0,'lab-ledger-record':n>=3?commit.refundId:'No commit yet'}))$(id).textContent=txt;
 btn.querySelector('span').textContent=s.button;btn.disabled=running;
 consoleEl.querySelectorAll('[data-lab-step]').forEach(el=>{const phase=Number(el.dataset.labStep);el.dataset.state=n>=phase?'done':'pending';if(n===phase||n===5&&phase===6)el.dataset.state='active';if(n===6)el.dataset.state='done'});
 const visible=logRows.filter(x=>x.stage<=n);
 $('lab-event-count').textContent=visible.length+' milestone'+(visible.length===1?'':'s');
 $('lab-log').replaceChildren(...visible.map((x,i)=>{const li=document.createElement('li'),num=document.createElement('span'),label=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');num.textContent=String(i+1).padStart(2,'0');strong.textContent=x.label;small.textContent=x.detail;label.append(strong,small);li.append(num,label);return li;}));
 if(!visible.length){const li=document.createElement('li');li.textContent='Begin the replay to inspect recorded event boundaries.';$('lab-log').append(li)}
}
function playSequence(seq){cancel();running=true;const delay=reduce.matches?0:760;seq.forEach((n,i)=>timers.push(setTimeout(()=>{if(i===seq.length-1)running=false;render(n)},i*delay)));}
btn.addEventListener('click',()=>{if(running)return;if(stage===0||stage===6){render(0);playSequence([1,2,3]);}else if(stage===3){render(4);}else if(stage===4){playSequence([5,6]);}});
reset.addEventListener('click',()=>{cancel();render(0)});
reduce.addEventListener?.('change',()=>{if(reduce.matches&&running){const next=stage<4?3:6;cancel();render(next)}});
$('lab-amount').textContent=formatMoney(record.amount,record.currency)+' · synthetic cancelled order';
render(0);
