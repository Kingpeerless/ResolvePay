import {openMerchant,openProvider} from './db.js';import {seed} from './fixtures.js';import {SimulatedProvider} from './providers.js';
import {LocalModel} from './model.js';import {runAgent} from './agent.js';import {createCloudTrace,CLOUD_PROJECT} from './cloud-trace.js';
import {writeCloudReceipt} from './trace-receipt.js';
let m,p,trace;let agentStatus='not-run';let run;let error=false;
const configured=!!(process.env.FI_API_KEY?.trim()&&process.env.FI_SECRET_KEY?.trim());
try{
 trace=createCloudTrace();m=openMerchant();p=openProvider();seed(m,p);
 run=await runAgent({db:m,provider:new SimulatedProvider(p),caseId:'wrong-currency',message:'My receipt is in dollars, but the order is in euros. Please investigate.',model:new LocalModel({baseURL:process.env.LOCAL_MODEL_URL}),tracer:trace.provider.getTracer('resolvepay-agent')});
 agentStatus=run.agentStatus;await trace.provider.forceFlush();
}catch(e){console.error('Integration not verified. Check local model, credentials and official collector connectivity.');error=true;}
finally{
 if(trace){try{await trace.provider.shutdown();}catch{error=true;}}
 const {attempted=0,accepted=0,failed=0,traceIds=[]}=trace?.stats??{};
 const verified=!error&&attempted>1&&accepted===attempted&&failed===0&&agentStatus==='completed'&&run?.decision==='ESCALATE';
 const receipt=writeCloudReceipt({schemaVersion:1,checkedAt:new Date().toISOString(),project:CLOUD_PROJECT,status:verified?'transport-accepted':configured?'failed':'not-configured',syntheticCase:'wrong-currency',agentStatus,decision:run?.decision==='ESCALATE'?'ESCALATE':'UNKNOWN',attemptedSpans:attempted,acceptedSpans:accepted,failedSpans:failed,traceIds:[...traceIds]});
 console.log(JSON.stringify({...receipt,transportVerified:verified,dashboardVerification:'Open Future AGI Observe and confirm the trace IDs appear; exporter acknowledgement alone does not establish dashboard indexing.'},null,2));if(!verified)process.exitCode=1;
 m?.close();p?.close();
}
