'use strict';
// Offline only: the adapter's real request is captured at its injected
// fetch boundary. Synthetic paid settings are not attestations for a live key.
const assert=require('node:assert/strict');
const test=require('node:test');
const {handle}=require('../api/tester.js');
const {complete}=require('../api/_academy-llm.js');
const model='nvidia/nemotron-3.5-lightning-30b-a3b';
const url='https://integrate.api.nvidia.com/v1/chat/completions';
const key='fixture-only-not-a-key';
const body={action:'aiCode',operation:'generate',language:'pine',kind:'indicator',prompt:'Draft a Pine v6 indicator that plots the close.'};
const candidate='//@version=6\nindicator("Close fixture")\nplot(close)';
const base={TESTER_AI:'on',TESTER_AI_PROVIDER:'nvidia',TESTER_AI_CREDIT_FENCE:'on',
 TESTER_AI_FUNDED_ROUTES:'nvidia',testernvidia:key,TESTER_NVIDIA_MODEL:model};
const paid={...base,TESTER_NVIDIA_PAID_MODEL:model,TESTER_NVIDIA_USD_PER_MTOK_IN:'1',TESTER_NVIDIA_USD_PER_MTOK_OUT:'1'};

async function run(env, {request=body, reservation='reserved', providerStatus=200}={}){
 const map=new Map(),res={setHeader(){},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;}};
 const state={calls:0,reservations:0,res,wire:null};
 const yes=Symbol('prior reservation');
 let allowance;
 await handle({method:'POST',headers:{host:'astraea.fixture.invalid',origin:'https://astraea.fixture.invalid'},body:request},res,{
  env,account:{u:'owner'},deps:{},store:{get(){throw Error('No account storage expected.');}},
  draftStore:{async get(k,fallback){return map.get(k)??fallback;},async update(k,fallback,f){const v=f(map.get(k)??fallback);map.set(k,v);return v;}},
  creditFence:{async reserve(e,usd){state.reservations++; if(e.ACADEMY_LLM_MODEL===model&&usd>0)allowance=yes;return {state:reservation};}},
  complete:(q,d)=>complete(q,{...d,fetch:async (target,init)=>{
   state.calls++;
   if(state.calls!==1||allowance!==yes)throw Error('No request may precede the fence or exceed one attempt.');
   state.wire={target,method:init.method,authorization:new Headers(init.headers).get('authorization'),body:JSON.parse(init.body)};
   return new Response(JSON.stringify(providerStatus===200?{choices:[{finish_reason:'stop',message:{content:JSON.stringify({code:candidate,explanation:'Plots close.'})}}],usage:{prompt_tokens:100,completion_tokens:32}}:{error:{message:'fixture rejected'}}),
    {status:providerStatus,headers:{'content-type':'application/json'}});
  }})
 });
 return state;
}

test('Astraea drafts review-only Pine through the guarded NVIDIA chat adapter exactly once (offline)',async()=>{
 const {res,calls,reservations,wire}=await run(paid);
 assert.equal(res.statusCode,200);
 assert.equal(res.body?.requiresReview,true);
 assert.equal(res.body?.provider,'NVIDIA');
 assert.equal(res.body?.code,candidate);
 assert.equal(calls,1);
 assert.equal(reservations,1);
 assert.equal(wire.target,url);
 assert.equal(wire.method,'POST');
 assert.equal(wire.authorization,'Bearer '+key);
 assert.equal(wire.body.model,model);
 assert.deepEqual(JSON.parse(wire.body.messages.find(x=>x.role==='user').content),
  {operation:body.operation,language:body.language,kind:body.kind,prompt:body.prompt});
});

test('free-only, unattested provider and denied credit never hit the NVIDIA transport',async()=>{
 for(const [env,opts,status] of [
  [base,{},503],
  [paid,{request:{...body,freeOnly:true}},400],
  [paid,{reservation:'limit'},429]
 ]){
  const {res,calls}=await run(env,opts);
  assert.equal(res.statusCode,status);
  assert.equal(calls,0);
 }
});

test('an upstream rejection cannot retry or fall back in the isolated NVIDIA fixture',async()=>{
 const {res,calls,reservations}=await run(paid,{providerStatus:429});
 assert.equal(res.statusCode,429);
 assert.equal(calls,1);
 assert.equal(reservations,1);
});

test('owner primary overrides private free only for the selected account and requires dedicated approval',async()=>{
 const env={...paid,TESTER_AI_PRIVATE_FREE:'openrouter',testeropenrouter:'unused',TESTER_OPENROUTER_FREE_MODEL:'fixture/example:free',
  TESTER_AI_PROVIDER:'openrouter',testernvidia:'unrelated',AUREUM_OWNER_AI:model,AUREUM_OWNER_NVIDIA_KEY:key};
 const {res,wire}=await run(env);
 assert.equal(res.statusCode,200);
 assert.equal(wire.authorization,'Bearer '+key);
 assert.equal(wire.body.model,model);
 const p=require('../api/_tester-providers.js');
 assert.equal(p.primaryConfigurations(env,{u:'fred'})[0].ACADEMY_LLM_PROVIDER,'OpenRouter');
 assert.equal(p.configurations(env,{u:'owner'})[0].ACADEMY_LLM_PROVIDER,'OpenRouter');
 assert.equal(p.diagnostics(env,{u:'owner'}).find(x=>x.id==='nvidia').configured,true);
 for(const change of [{AUREUM_OWNER_NVIDIA_KEY:''},{TESTER_AI:'off'},{TESTER_NVIDIA_PAID_MODEL:'other'},{TESTER_AI_CREDIT_FENCE:'off'},{TESTER_AI_FUNDED_ROUTES:'openrouter'}]){
  const blocked=await run({...env,...change});
  assert.equal(blocked.calls,0);
  assert.equal(blocked.res.statusCode,503);
 }
});
