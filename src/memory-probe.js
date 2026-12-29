import {openMerchant,openProvider} from './db.js';
import {seed} from './fixtures.js';
import {SimulatedProvider} from './providers.js';
import {runAgent} from './agent.js';
import {LocalModel} from './model.js';
import {register,ProjectType} from '@traceai/fi-core';
import {mkdirSync,writeFileSync} from 'node:fs';
// Provenance probe: fresh and repeated investigations of the same synthetic case.
const db=openMerchant(),p=openProvider();seed(db,p);const provider=new SimulatedProvider(p);
const outputs=[];const spans=[];
const processor={onStart(){},onEnd(s){spans.push({name:s.name,traceId:s.spanContext().traceId,spanId:s.spanContext().spanId,parentSpanId:s.parentSpanContext?.spanId??null,attributes:s.attributes});},forceFlush:async()=>{},shutdown:async()=>{}};
const trace=register({projectName:'resolvepay-memory-probe',projectType:ProjectType.OBSERVE,spanProcessors:[processor]});const tracer=trace.getTracer('resolvepay-agent');
try{
 for(const [stage,message] of [['fresh','I paid yesterday. Has my item arrived?'],['repeat','I asked before, can you please check again?']]){
  const model=new LocalModel();const observed=[];
  const wrapped={async choose(system,input,allowed){if(Object.hasOwn(input.observations??{},'history'))observed.push(input.observations.history);return model.choose(system,input,allowed);}};
  const result=await runAgent({db,provider,caseId:'paid-delivered',message,model:wrapped,tracer});
  const historyObservation=observed.at(-1)??null;
  outputs.push({stage,runId:result.runId,agentStatus:result.agentStatus,decision:result.decision,tools:result.steps.filter(x=>x.kind==='tool').map(x=>({action:x.action,historyEntries:x.historyEntries??null})),historyObservation,historyRequired:result.historyRequired??null,historyUsed:result.historyUsed??null,financialWriteAuthorized:result.financialWriteAuthorized});
 }
}finally{await trace.forceFlush();await trace.shutdown();db.close();p.close();}
const report={scope:'Actual local Qwen inference and TraceAI SDK; predeclared synthetic fresh/repeat probe, no external transactions',at:new Date().toISOString(),outputs,spans};
mkdirSync('reports',{recursive:true});writeFileSync('reports/memory-probe.json',JSON.stringify(report,null,2));console.log(JSON.stringify({scope:report.scope,outputs,traceSpans:spans.length},null,2));
if(outputs.some(x=>x.agentStatus!=='completed'||x.decision!=='DELIVERED')||outputs[0].historyObservation?.length!==0||outputs[1].historyRequired!==true||outputs[1].historyUsed!==true||!outputs[1].historyObservation?.some(e=>e.decision==='DELIVERED'))process.exitCode=1;
