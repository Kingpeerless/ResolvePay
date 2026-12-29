import { readFileSync } from 'node:fs';
// OpenAI-compatible JSON completion against a locally running llama.cpp server.
// No API key or external inference provider is required for the demonstrated model.
export class LocalModel {
  constructor({baseURL='http://127.0.0.1:8080/v1', model='resolvepay-qwen', fetchImpl=fetch, apiKey=process.env.LOCAL_MODEL_API_KEY}={}) {
    const url=new URL(baseURL);
    if(url.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.username||url.password||url.search||url.hash) throw new Error('Only a local inference endpoint is allowed');
    this.baseURL=url.href.replace(/\/$/,'');this.model=model;this.fetch=fetchImpl;this.calls=0;
    if(!apiKey){try{apiKey=readFileSync(new URL('../.local-model/api-key',import.meta.url),'utf8').trim();}catch(e){if(e.code!=='ENOENT')throw e;}}
    this.apiKey=apiKey;
  }
  async choose(system,input,allowed) {
    if(!Array.isArray(allowed)||!allowed.length) throw new Error('No allowed actions');
    this.calls++;
    const response=await this.fetch(this.baseURL+'/chat/completions',{
      method:'POST',headers:{'content-type':'application/json',...(this.apiKey?{authorization:'Bearer '+this.apiKey}:{})},redirect:'error',signal:AbortSignal.timeout(60000),
      body:JSON.stringify({model:this.model,temperature:0,max_tokens:48,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],
        response_format:{type:'json_schema',json_schema:{name:'choice',strict:true,schema:{type:'object',properties:{choice:{type:'string',enum:allowed}},required:['choice'],additionalProperties:false}}}})
    });
    if(!response.ok) throw new Error('Local inference unavailable: HTTP '+response.status);
    const json=await response.json();const raw=json.choices?.[0]?.message?.content;
    if(typeof raw!=='string'||raw.length>2000) throw new Error('Invalid model output');
    return JSON.parse(raw);
  }
}
