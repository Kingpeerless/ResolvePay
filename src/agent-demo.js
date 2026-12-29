import { openMerchant, openProvider } from './db.js';
import { seed } from './fixtures.js';
import { SimulatedProvider } from './providers.js';
import { LocalModel } from './model.js';
import { runAgent } from './agent.js';
import {createCloudTrace} from './cloud-trace.js';
const m=openMerchant(),p=openProvider();seed(m,p);
const id=process.argv[2]??'wrong-amount';const message=process.argv[3]??'I don pay since yesterday, my order never reach. Please check am.';
const cloud=process.env.FI_API_KEY&&process.env.FI_SECRET_KEY?createCloudTrace():null;
const trace=cloud?.provider??null;
try{
 const result=await runAgent({db:m,provider:new SimulatedProvider(p),caseId:id,message,model:new LocalModel({baseURL:process.env.LOCAL_MODEL_URL}),tracer:trace?.getTracer('resolvepay-agent')});
 console.log(JSON.stringify(result,null,2));if(result.agentStatus!=='completed')process.exitCode=1;
}finally{if(trace){await trace.forceFlush();await trace.shutdown();console.log('Collector acknowledged '+cloud.stats.accepted+'/'+cloud.stats.attempted+' synthetic spans; verify Observe dashboard.');}m.close();p.close();}
