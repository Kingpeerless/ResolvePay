import { createSpanExporter, register, ProjectType, SimpleSpanProcessor } from '@traceai/fi-core';
export const CLOUD_PROJECT='resolvepay-hackathon-simulation';
export const CLOUD_ENDPOINT='https://api.futureagi.com/tracer/v1/traces';
// Track real exporter acknowledgements rather than calling forceFlush success proof of ingestion.
export function trackedExporter(inner){
 const stats={attempted:0,accepted:0,failed:0,traceIds:new Set()};
 return {stats,exporter:{export(spans,callback){stats.attempted+=spans.length;for(const s of spans)stats.traceIds.add(s.spanContext().traceId);let settled=false;
  const finish=result=>{if(settled)return;settled=true;if(result?.code===0)stats.accepted+=spans.length;else stats.failed+=spans.length;callback(result);};
  try{inner.export(spans,finish);}catch{finish({code:1,error:new Error('Trace export failed')});}
 },forceFlush:()=>inner.forceFlush?.()??Promise.resolve(),shutdown:()=>inner.shutdown()}};
}
export function buildTrackedProvider(inner,{projectName=CLOUD_PROJECT,setGlobalTracerProvider=true}={}){
 const {stats,exporter}=trackedExporter(inner);
 const provider=register({projectName,projectType:ProjectType.OBSERVE,spanProcessors:[new SimpleSpanProcessor(exporter)],setGlobalTracerProvider});
 return {provider,stats};
}
export function createCloudTrace(){
 if(!process.env.FI_API_KEY?.trim()||!process.env.FI_SECRET_KEY?.trim())throw new Error('Set both Future AGI keys locally before running cloud tracing');
 // Only the official HTTPS cloud collector; do not forward keys to arbitrary endpoints.
 for(const name of ['FI_BASE_URL','FI_TRACES_URL','FI_COLLECTOR_ENDPOINT'])if(process.env[name]&&!['https://api.futureagi.com','https://api.futureagi.com/','https://api.futureagi.com/tracer/v1/traces'].includes(process.env[name]))throw new Error('Custom Future AGI endpoint is disabled for this cloud demo');
 return buildTrackedProvider(createSpanExporter({endpoint:CLOUD_ENDPOINT}));
}
