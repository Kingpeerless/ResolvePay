import {createCloudTrace} from './cloud-trace.js';
import { openMerchant, openProvider } from './db.js';
import { seed } from './fixtures.js';
import { SimulatedProvider } from './providers.js';
import { investigate } from './investigation.js';

// Explicit opt-in; this program sends only seeded synthetic fixture trace metadata.
if(!process.env.FI_API_KEY||!process.env.FI_SECRET_KEY){
 console.error('Set FI_API_KEY and FI_SECRET_KEY locally to export synthetic traces.');process.exit(1);
}
const cloud=createCloudTrace();const provider=cloud.provider;
const tracer=provider.getTracer('resolvepay-core');
const m=openMerchant(),p=openProvider();seed(m,p);
try{
 await tracer.startActiveSpan('resolvepay.investigate',async span=>{
   span.setAttribute('fi.span.kind','CHAIN');span.setAttribute('resolvepay.mode','simulation');
   try{
     const result=await investigate(m,new SimulatedProvider(p),'wrong-amount');
     span.setAttribute('resolvepay.decision',result.decision);
     span.setAttribute('resolvepay.evidence_count',result.evidence.length);
     console.log('Synthetic case decision: '+result.decision);
   }finally{span.end();}
 });
}finally{
 await provider.forceFlush();await provider.shutdown();m.close();p.close();console.log('Collector acknowledged '+cloud.stats.accepted+'/'+cloud.stats.attempted+' synthetic spans; verify dashboard.');if(cloud.stats.failed||!cloud.stats.accepted)process.exitCode=1;
}
