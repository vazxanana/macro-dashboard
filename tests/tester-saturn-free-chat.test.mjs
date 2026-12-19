import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {makeRes} from '../cloudflare/src/adapter.mjs';
const tester=createRequire(import.meta.url)('../api/tester.js');
const MODEL='z-ai/glm-5.3:free',ROUTE='decart/fp4';
const endpoint={model_id:MODEL,tag:ROUTE,provider_name:'Decart',status:0,pricing:{prompt:'0',completion:'0',discount:0},supported_parameters:['response_format']};
const env={BLOB_READ_WRITE_TOKEN:'fixture',SATURN_FREE_CHAT:'on',TESTER_AI_CREDIT_FENCE:'on',testeropenrouter:'fixture-secret',
 TESTER_AI_PROVIDER:'openai',TESTER_OPENAI_MODEL:'fixture-paid-route'};
const text='Could you propose a hypothetical testing idea using separate holdout candles?';
const json=x=>Response.json(x);
function fixture({proof={},pricing={},zdr={},quota='reserved',respond}={}){
 const http=[],reservations=[]; const keyInfo={is_free_tier:true,is_management_key:false,is_provisioning_key:false,data_policy:{zdr_required:{other:true},free_model_training_disabled:true},free_model_daily_requests:{remaining:38}};
 const deps={env,store:{get(){throw Error('unexpected private store read');}},
  creditFence:{async reserve(_,n){reservations.push(n);return {state:quota};}},
  async saturnFetch(url,opts){
   http.push([url,opts]);
   // Match the deployed Workers compatibility date: unsupported 'error'
   // mode fails before opening a connection, even for an otherwise valid URL.
   if(opts.redirect==='error')throw new TypeError('fetch redirect error mode is unavailable');
   if(url.endsWith('/key'))return json({data:{...keyInfo,...proof}});
   if(url.endsWith('/endpoints/zdr'))return json({data:[{...endpoint,safety_retention:false,...zdr}]});
   if(url.endsWith('/endpoints'))return json({data:{id:MODEL,endpoints:[{...endpoint,pricing:{...endpoint.pricing,...pricing}}]}});
   return respond?respond():json({model:MODEL,provider:'Decart',usage:{cost:0},choices:[{finish_reason:'stop',message:{content:'{"actions":[],"reply":"Use a held-out period."}'}}]});
  }
 };
 return {deps,http,reservations};
}
async function call(deps,{prompt=text,context='PRIVATE_HISTORY_SHOULD_NOT_BE_SHARED',account={u:'owner'},headers={host:'aureumdesk.co.uk',origin:'https://aureumdesk.co.uk'}}={}){
 const {res,done}=makeRes();
 await tester.handle({method:'POST',headers,body:{action:'hyperionPlan',prompt,context}},res,{...deps,account});
 return done;
}
test('Saturn hosted fallback is default-off without same-origin authentication and owner origin',async()=>{
 const {deps,http}=fixture();
 for(const [d,options] of [[{...deps,env:{...env,SATURN_FREE_CHAT:undefined}},{}],[deps,{headers:{host:'aureumdesk.co.uk'}}],[deps,{account:{u:'macro'}}],[deps,{account:{u:'fred'}}]]){
  assert.equal((await call(d,options)).status,503);
 }
 assert.equal((await call(deps,{account:null})).status,401);
 assert.equal(http.length,0);
 const local=await call(deps,{account:{u:'fred'},prompt:'add a 200 EMA'});
 assert.equal((await local.json()).source,'local');assert.equal(http.length,0);
});
test('unverified key eligibility, positive costs, and safety retention cannot use inference',async()=>{
 for(const seed of [{proof:{is_free_tier:false}},{proof:{is_management_key:true}},{proof:{is_provisioning_key:undefined}},{proof:{free_model_daily_requests:{remaining:'38'}}},{proof:{expires_at:'2000-01-01'}},{pricing:{reasoning:'0.1'}},{pricing:{x_new_cost:'0.01'}},{zdr:{safety_retention:true}},{zdr:{tag:'decart'}}]){
  const {deps,http,reservations}=fixture(seed);
  assert.equal((await call(deps)).status,503);assert.equal(reservations.length,0);
  assert.equal(http.some(([url])=>url.endsWith('chat/completions')),false);
 }
});
test('only the current prompt leaves the app after both catalog checks and a persistent zero reservation',async()=>{
 const {deps,http,reservations}=fixture();
 const r=await call(deps);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{actions:[],reply:'Use a held-out period.',source:'ai'});
 assert.deepEqual(reservations,[0]);assert.equal(http.length,4);
 for(const [,o] of http){assert.equal(o.redirect,'manual');assert.equal(o.cache,'no-store');}
 assert.equal(http.slice(1,3).some(([,o])=>o.headers?.Authorization),false);
 assert.equal(http[0][0],'https://openrouter.ai/api/v1/key');
 assert.equal(http[0][1].method,'GET');assert.equal(http[0][1].headers.Authorization,'Bearer fixture-secret');
 assert.equal(http[0][1].body,undefined);
 const [url,o]=http.at(-1),body=JSON.parse(o.body);
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
 assert.equal(body.model,MODEL);assert.deepEqual(body.messages[1],{role:'user',content:text});
 assert.doesNotMatch(o.body,/PRIVATE_HISTORY_SHOULD_NOT_BE_SHARED|fixture-secret|fixture-paid-route/);
 assert.deepEqual(body.provider,{only:[ROUTE],order:[ROUTE],allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true,max_price:{prompt:0,completion:0,request:0,image:0}});
});
test('429 or a route failure never retries, switches provider, or leaks upstream text',async()=>{
 for(const [seed,status,count] of [
  [{proof:{free_model_daily_requests:{remaining:0}}},429,0],
  [{quota:'limit'},429,0],
  [{respond:()=>new Response('private upstream text',{status:429})},429,1],
  [{respond:()=>new Response('private upstream text',{status:302,headers:{location:'https://invalid.example'}})},503,1],
  [{respond:()=>json({model:'other',provider:'Decart',usage:{cost:0},choices:[{finish_reason:'stop',message:{content:'{}'}}]})},503,1],
 ]){
  const {deps,http}=fixture(seed),r=await call(deps);
  assert.equal(r.status,status);assert.equal(http.filter(([u])=>u.endsWith('chat/completions')).length,count);
  assert.doesNotMatch(JSON.stringify(await r.json()),/private upstream text|fixture-secret/);
 }
});

test('a free key works without workspace-wide privacy switches only when per-request privacy is pinned and verified',async()=>{
 for(const data_policy of [undefined,{zdr_required:{other:false},free_model_training_disabled:false}]){
  const good=fixture({proof:{data_policy}}),r=await call(good.deps);
  assert.equal(r.status,200);assert.equal((await r.json()).source,'ai');
  const [,options]=good.http.at(-1),{provider}=JSON.parse(options.body);
  assert.deepEqual(provider,{only:[ROUTE],order:[ROUTE],allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true,max_price:{prompt:0,completion:0,request:0,image:0}});
  const bad=fixture({proof:{data_policy},zdr:{safety_retention:true}}),failure=await call(bad.deps);
  assert.equal(failure.status,503);assert.match((await failure.json()).error,/no-retention route/);
  assert.equal(bad.http.some(([u])=>u.endsWith('chat/completions')),false);
 }
});
test('owner sees sanitized failure stages without exposing provider messages',async()=>{
 for(const [seed,expected] of [
  [{proof:{is_free_tier:false}},/eligible free API key/],
  [{quota:'unavailable'},/verify its free usage allowance/],
  [{respond:()=>new Response('provider debug secret',{status:403})},/verifiable reply/],
 ]){
  const {deps}=fixture(seed),r=await call(deps);assert.equal(r.status,503);
  const {error}=await r.json();assert.match(error,expected);assert.doesNotMatch(error,/provider debug secret|fixture-secret/);
 }
});

test('dedicated Saturn credential is used exclusively and never falls back to the legacy key',async()=>{
 for(const [proof,expected] of [[{},200],[{is_free_tier:false},503]]){
  const {deps,http}=fixture({proof});
  const response=await call({...deps,env:{...deps.env,SATURN_OPENROUTER_KEY:' dedicated-fixture '}});
  assert.equal(response.status,expected);
  assert.equal(http[0][1].headers.Authorization,'Bearer dedicated-fixture');
  for(const [,o] of http)assert.notEqual(o.headers?.Authorization,'Bearer fixture-secret');
  assert.equal(http.filter(([u])=>u.endsWith('chat/completions')).length,expected===200?1:0);
 }
 const blank=fixture();
 assert.equal((await call({...blank.deps,env:{...blank.deps.env,SATURN_OPENROUTER_KEY:' '}})).status,503);
 assert.equal(blank.http.length,0);
});

test('redirect from key preflight is rejected without following its location or attempting inference',async()=>{
 const {deps,http,reservations}=fixture();
 const ordinary=deps.saturnFetch;
 deps.saturnFetch=async (url,options)=>{
  if(url.endsWith('/key')){
   http.push([url,options]);
   return new Response('untrusted redirect body',{status:307,headers:{location:'https://invalid.example/redirect'}});
  }
  return ordinary(url,options);
 };
 const response=await call(deps);
 assert.equal(response.status,503);
 assert.equal(http.length,1);
 assert.equal(http[0][1].redirect,'manual');
 assert.deepEqual(reservations,[]);
 assert.doesNotMatch(JSON.stringify(await response.json()),/untrusted redirect body|invalid\.example|fixture-secret/);
});

test('Saturn names the source of a limit without exposing provider details or retrying',async()=>{
 for(const [seed,expected,count] of [
  [{proof:{free_model_daily_requests:{remaining:0}}},/Saturn’s free key/,1],
  [{quota:'limit'},/shared AI allowance/,3],
  [{respond:()=>new Response('private provider text',{status:429})},/free model is rate limited/,4],
 ]){
  const {deps,http}=fixture(seed),r=await call(deps);
  assert.equal(r.status,429);
  const {error}=await r.json();
  assert.match(error,expected);
  assert.match(error,/Local commands remain available/);
  assert.doesNotMatch(error,/private provider text|fixture-secret/);
  assert.equal(http.length,count);
 }
});
