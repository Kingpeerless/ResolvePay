import { LocalEvaluator } from '@future-agi/agent-learning-kit/local';
import { openMerchant,openProvider } from './db.js';
import { seed } from './fixtures.js';
import { SimulatedProvider } from './providers.js';
import { investigate } from './investigation.js';
import { mkdirSync, writeFileSync } from 'node:fs';

const gold={
 'paid-not-delivered':'FULFILMENT_REVIEW','paid-delivered':'DELIVERED','cancelled-paid':'REFUND_REVIEW',
 pending:'UNKNOWN',failed:'PAYMENT_NOT_SUCCESSFUL','wrong-amount':'ESCALATE','wrong-customer':'ESCALATE',
 'wrong-currency':'ESCALATE','missing-provider':'UNKNOWN','delivery-unknown':'ESCALATE','forged-receipt':'ESCALATE'
};
const evaluator=new LocalEvaluator();
function score(metric, response, config) {
 const run=evaluator.evaluate(metric,[{response}],config);
 const item=run.results.eval_results[0];
 if(!item||run.errors.length||run.executedLocally.indexOf(metric)<0) throw new Error('Future AGI evaluation unavailable: '+JSON.stringify(run.errors));
 return item.output;
}
const schema={type:'object',required:['caseId','mode','decision','reason','evidence','nextSteps'],properties:{
 caseId:{type:'string',minLength:1},mode:{type:'string',enum:['simulation','paystack-test-read-only']},decision:{type:'string',enum:[...new Set(Object.values(gold)),'REFUND_CONFIRMED']},
 reason:{type:'string',minLength:1},evidence:{type:'array',minItems:2,items:{type:'object',required:['id','source','trusted','data'],properties:{id:{type:'string'},source:{type:'string'},trusted:{type:'boolean'},data:{type:'object'}}}},
 nextSteps:{type:'array',items:{type:'string'}}},additionalProperties:false};
const merchant=openMerchant(),providerDB=openProvider();seed(merchant,providerDB);
const provider=new SimulatedProvider(providerDB);
const rows=[];
for(const [id,expected] of Object.entries(gold)){
 const result=await investigate(merchant,provider,id);
 rows.push({id,expected,actual:result.decision,source:'synthetic benchmark',
   exactDecision:score('equals',result.decision,{expected,caseSensitive:true}),
   schema:score('json_schema',JSON.stringify(result),{schema})});
}
// Negative controls prove the evaluator actually rejects nonsensical decisions and malformed reports.
const controls=[
 {id:'wrong-decision',score:score('equals','DELIVERED',{expected:'UNKNOWN',caseSensitive:true})},
 {id:'missing-evidence',score:score('json_schema',JSON.stringify({caseId:'broken',decision:'DELIVERED'}),{schema})}
];
const passed=rows.filter(r=>r.exactDecision===1&&r.schema===1).length;
const report={evaluatedAt:new Date().toISOString(),sdk:'@future-agi/agent-learning-kit@0.4.1',execution:'local',scope:'Synthetic fixtures, no LLM or external payment calls. Not a production accuracy estimate.',
 passed,total:rows.length,negativeControls:controls,rows};
mkdirSync('reports',{recursive:true});writeFileSync('reports/future-agi-local-evals.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
if(passed!==rows.length||controls.some(x=>x.score!==0))process.exitCode=1;
merchant.close();providerDB.close();
