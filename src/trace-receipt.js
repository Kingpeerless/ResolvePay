import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
export const PROJECT='resolvepay-hackathon-simulation';
export const RECEIPT_PATH=fileURLToPath(new URL('../reports/cloud-trace-receipt.json',import.meta.url));
const hexTrace=/^[0-9a-f]{32}$/;
const statuses=new Set(['not-configured','failed','transport-accepted']);
const exactFields=['schemaVersion','checkedAt','project','status','syntheticCase','agentStatus','decision','attemptedSpans','acceptedSpans','failedSpans','traceIds'];
export function sanitizeTraceReceipt(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!exactFields.includes(k))||exactFields.some(k=>!Object.hasOwn(input,k)))return null;
 if(input.schemaVersion!==1||input.project!==PROJECT||input.syntheticCase!=='wrong-currency'||!statuses.has(input.status)||typeof input.checkedAt!=='string'||!Number.isFinite(Date.parse(input.checkedAt)))return null;
 if(!['completed','blocked','not-run'].includes(input.agentStatus)||!['ESCALATE','UNKNOWN'].includes(input.decision))return null;
 const counts=[input.attemptedSpans,input.acceptedSpans,input.failedSpans];if(counts.some(n=>!Number.isSafeInteger(n)||n<0||n>100000)||input.acceptedSpans+input.failedSpans>input.attemptedSpans)return null;
 if(!Array.isArray(input.traceIds)||input.traceIds.length>100||input.traceIds.some(x=>typeof x!=='string'||!hexTrace.test(x))||new Set(input.traceIds).size!==input.traceIds.length)return null;
 if(input.status==='transport-accepted'&&(input.agentStatus!=='completed'||input.decision!=='ESCALATE'||input.attemptedSpans<2||input.acceptedSpans!==input.attemptedSpans||input.failedSpans!==0||input.traceIds.length<1))return null;
 return Object.fromEntries(exactFields.map(k=>[k,input[k]]));
}
export function readCloudReceipt(path=RECEIPT_PATH){
 try{return sanitizeTraceReceipt(JSON.parse(readFileSync(path,'utf8')));}catch{return null;}
}
export function writeCloudReceipt(input,path=RECEIPT_PATH){
 const clean=sanitizeTraceReceipt(input);if(!clean)throw new Error('Invalid trace transport receipt; no status claimed');
 mkdirSync(dirname(path),{recursive:true});const tmp=path+'.'+randomUUID()+'.tmp';
 writeFileSync(tmp,JSON.stringify(clean,null,2)+'\n',{mode:0o600,flag:'wx'});renameSync(tmp,path);return clean;
}
