import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {makeRes} from '../cloudflare/src/adapter.mjs';
const require=createRequire(import.meta.url),tester=require('../api/tester.js');
const {memoryStore}=require('../api/_academy-store.js');
const MODEL='fixture/astraea-current:free';
const env={BLOB_READ_WRITE_TOKEN:'fixture',SATURN_FREE_CHAT:'on',TESTER_AI_CREDIT_FENCE:'on',
 TESTER_AI_PRIVATE_FREE:'openrouter',TESTER_OPENROUTER_FREE_MODEL:MODEL,testeropenrouter:'shared-fixture',
 SATURN_OPENROUTER_KEY:'unused-private-fixture',SATURN_FREE_MODEL:'unused/saturn:free',
 TESTER_AI_PROVIDER:'openrouter',TESTER_AI_FUNDED_ROUTES:'openrouter',TESTER_OPENROUTER_MODEL:'fixture/metered',
 TESTER_OPENROUTER_PAID_MODEL:'fixture/metered',TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',TESTER_OPENROUTER_USD_PER_MTOK_OUT:'1'};
const prompt='Could you propose a hypothetical testing idea using separate holdout candles?';
const reply=()=>Response.json({model:MODEL,usage:{prompt_tokens:120,completion_tokens:10,cost:0},choices:[
 {finish_reason:'stop',message:{content:JSON.stringify({actions:[],reply:'Use a held-out period.'})}}]});
function fixture({quota='reserved',respond=reply,configuration=env}={}){
 const http=[],reservations=[];
 const deps={env:configuration,draftStore:memoryStore(),store:{get(){throw Error('unexpected private store read');}},
  creditFence:{async reserve(_,n){reservations.push(n);return {state:quota};}},
  async fetch(url,opts){http.push([url,opts]);return respond();}};
 return {deps,http,reservations};
}
async function call(deps,{input=prompt,account={u:'owner'},headers={host:'aureumdesk.co.uk',origin:'https://aureumdesk.co.uk'}}={}){
 const {res,done}=makeRes();
 await tester.handle({method:'POST',headers,body:{action:'hyperionPlan',prompt:input,context:'PRIVATE_HISTORY_DO_NOT_SEND',
  user:'owner',keySlot:1,keyRevision:'forged',code:'PRIVATE_SOURCE_DO_NOT_SEND'}},res,{...deps,account});
 return done;
}
test('Saturn uses the exact site model and key a default Astraea draft selects, without private context',async()=>{
 const {deps,http,reservations}=fixture(),r=await call(deps);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{actions:[],reply:'Use a held-out period.',source:'ai'});
 assert.deepEqual(reservations,[0]);assert.equal(http.length,1);
 const [url,o]=http[0], body=JSON.parse(o.body);
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(o.redirect,'manual');
 assert.equal(o.headers.Authorization,'Bearer shared-fixture');
 assert.equal(body.model,MODEL);assert.equal(body.messages[1].content,prompt);
 assert.deepEqual(body.provider,{allow_fallbacks:false,data_collection:'deny',zdr:true,max_price:{prompt:0,completion:0,request:0,image:0}});
 assert.doesNotMatch(o.body,/PRIVATE_HISTORY|PRIVATE_SOURCE|unused\/saturn|fixture\/metered|unused-private-fixture|forged/);
 assert.equal((await call(deps)).status,200);assert.equal(http.length,2,'no inference cache serves a stale duplicate');
});
test('only same-origin authenticated Owner uses hosted Saturn; local commands still work',async()=>{
 const {deps,http}=fixture();
 for(const options of [{account:{u:'macro'}},{account:{u:'fred'}},{headers:{host:'aureumdesk.co.uk'}}])
  assert.equal((await call(deps,options)).status,503);
 assert.equal((await call(deps,{account:null})).status,401);
 assert.equal((await (await call(deps,{account:{u:'fred'},input:'add a 200 EMA'})).json()).source,'local');
 assert.equal(http.length,0);
});
test('off, missing, unapproved, or only metered route makes no call',async()=>{
 for(const configuration of [{SATURN_FREE_CHAT:undefined},{TESTER_AI:'off'},{TESTER_AI_CREDIT_FENCE:'off'},
  {ACADEMY_LLM_STOP:'on'},{TESTER_AI_PRIVATE_FREE:undefined},{TESTER_OPENROUTER_FREE_MODEL:'openrouter/free'},
  {testeropenrouter:undefined},{TESTER_OPENROUTER_FREE_MODEL:undefined}]){
  const {deps,http,reservations}=fixture({configuration:{...env,...configuration}});
  assert.equal((await call(deps)).status,503);assert.deepEqual(http,[]);assert.deepEqual(reservations,[]);
 }
});
test('shared fence and provider limit are distinct, no retry and no leaked body',async()=>{
 for(const [quota,respond,status,count,message] of [
  ['limit',reply,429,0,/shared AI allowance is full/],
  ['unavailable',reply,503,0,/allowance is unavailable/],
  ['reserved',()=>new Response('provider debug secret',{status:429}),429,1,/shared model is rate limited/],
  ['reserved',()=>new Response('provider debug secret',{status:307,headers:{Location:'https://example.invalid'}}),503,1,/did not return a usable reply/],
 ]){
  const {deps,http}=fixture({quota,respond}),r=await call(deps);
  assert.equal(r.status,status);assert.equal(http.length,count);
  const x=JSON.stringify(await r.json());assert.match(x,message);assert.doesNotMatch(x,/provider debug secret|example.invalid|shared-fixture/);
 }
});

test('only explicit upstream capacity tries the approved Flint backup with a second zero-dollar reservation',async()=>{
 const seed={status:0,tag:'recursive/bf16',provider_name:'Recursive',supported_parameters:['response_format','reasoning'],pricing:{prompt:'0',completion:'0',discount:0}};
 const model='recursive/flint-v1.1:free';
 const make=({endpoint=seed,finish='stop',cost=0,replyProvider='Recursive',replyModel=model,backupStatus=200,key='unused-private-fixture',extraFence='reserved',primaryStatus=429,source='upstream_provider_shared_pool'}={})=>{
  const {deps,http,reservations}=fixture({configuration:{...env,SATURN_OPENROUTER_KEY:key}});
  deps.fetch=async(url,o)=>{
   http.push([url,o]);
   if(url.includes('/models/'))return Response.json({data:{id:model,endpoints:[endpoint]}});
   if(http.length===1)return Response.json({error:{metadata:{limit_source:source}}},{status:primaryStatus});
   return Response.json({model:replyModel,provider:replyProvider,usage:{cost},choices:[{finish_reason:finish,
    message:{content:JSON.stringify({actions:[{type:'backtest'}],reply:'Flint replied.'})}}]},{status:backupStatus});
  };
  deps.creditFence.reserve=async(_,n)=>{reservations.push(n);return {state:reservations.length===1?'reserved':extraFence};};
  return {deps,http,reservations};
 };
 const ok=make(),r=await call(ok.deps);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{actions:[],reply:'Flint replied.',source:'ai'});
 assert.deepEqual(ok.reservations,[0,0]);assert.equal(ok.http.length,3);
 assert.equal(ok.http[1][1].headers.Authorization,undefined,'never send keys to the catalog');
 const [url,o]=ok.http[2],body=JSON.parse(o.body);
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(o.redirect,'manual');
 assert.equal(o.headers.Authorization,'Bearer unused-private-fixture');
 assert.equal(body.model,model);assert.equal(body.messages[1].content,prompt);
 assert.deepEqual(body.response_format,{type:'json_object'});
 assert.equal(body.max_tokens,600);
 assert.deepEqual(body.reasoning,{max_tokens:96,exclude:true});
 assert.match(body.messages[0].content,/No tools or workspace actions/);
 assert.equal(body.messages[0].content.length<900,true);   // its own short instructions and the safety rule (api/_care.js), no desk knowledge
 assert.deepEqual(body.provider,{only:['recursive/bf16'],order:['recursive/bf16'],allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:false,max_price:{prompt:0,completion:0,request:0,image:0}});
 assert.doesNotMatch(o.body,/PRIVATE_HISTORY|PRIVATE_SOURCE|shared-fixture|unused-private-fixture/);
 for(const [fixture0,status,calls] of [
  [{source:'openrouter_free_tier_per_minute'},429,1],[{source:'unknown'},429,1],[{primaryStatus:503},503,1],
  [{key:''},503,1],[{endpoint:{...seed,pricing:{...seed.pricing,reasoning:'0.001'}}},503,2],
  [{endpoint:{...seed,tag:'recursive/unapproved'}},503,2],
  [{endpoint:{...seed,supported_parameters:[]}},503,2],[{extraFence:'limit'},429,2],
  [{backupStatus:429},429,3],[{replyProvider:'Unapproved'},503,3],[{replyModel:'other/chat:free'},503,3],
  [{cost:0.001},503,3],[{finish:'length'},503,3],
 ]){
  const check=make(fixture0),res=await call(check.deps);
  assert.equal(res.status,status,JSON.stringify(fixture0));assert.equal(check.http.length,calls);
  assert.doesNotMatch(JSON.stringify(await res.json()),/unused-private-fixture|shared-fixture|Flint replied/);
 }
});

test('Lightning chat reserves metered credit, sends only the current prompt and never falls back',async()=>{
 const model='nvidia/nemotron-3.5-lightning-30b-a3b';
 const configuration={...env,TESTER_AI:'on',AUREUM_OWNER_AI:model,AUREUM_OWNER_NVIDIA_KEY:'fixture-nvidia',
  TESTER_AI_FUNDED_ROUTES:'nvidia',TESTER_NVIDIA_PAID_MODEL:model,TESTER_NVIDIA_USD_PER_MTOK_IN:'1',TESTER_NVIDIA_USD_PER_MTOK_OUT:'1'};
 const {deps,http,reservations}=fixture({configuration,respond:()=>Response.json({model,usage:{prompt_tokens:50,completion_tokens:15},
  choices:[{finish_reason:'stop',message:{content:JSON.stringify({actions:[],reply:'Use a held-out period.'})}}]})});
 assert.equal((await call(deps)).status,200);
 assert.ok(reservations.length===1&&reservations[0]>0);
 assert.equal(http.length,1);
 const [url,opts]=http[0],body=JSON.parse(opts.body);
 assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');
 assert.equal(opts.headers.Authorization,'Bearer fixture-nvidia');
 assert.equal(body.model,model);
 assert.equal(body.messages[1].content,prompt);
 assert.doesNotMatch(opts.body,/PRIVATE_HISTORY|PRIVATE_SOURCE|forged/);
 for(const change of [{quota:'denied'},{configuration:{...configuration,AUREUM_OWNER_NVIDIA_KEY:''}},{configuration:{...configuration,ACADEMY_LLM_STOP:'on'}}]){
  const blocked=fixture({configuration,...change});
  assert.notEqual((await call(blocked.deps)).status,200);
  assert.equal(blocked.http.length,0);
 }
 const rejected=fixture({configuration,respond:()=>Response.json({error:{}},{status:429})});
 assert.equal((await call(rejected.deps)).status,429);
 assert.equal(rejected.http.length,1);
});

// 23 Dec 2026, owner: "Should be able to have human conversation with him"
test('a talk remembers itself for the owner, and nothing else goes out',async()=>{
 const H=require('../api/_hyperion.js'),{deps,http}=fixture({respond:()=>Response.json({model:MODEL,usage:{cost:0},choices:[{finish_reason:'stop',message:{content:'{"reply":"Two losses hurt. What happened on the second one?"}'}}]})});
 const talk=async(prompt,extra={},account={u:'owner'},more={})=>{const {res,done}=makeRes();await tester.handle({method:'POST',headers:{host:'aureumdesk.co.uk',origin:'https://aureumdesk.co.uk'},body:{action:'hyperionPlan',prompt,talk:true,context:'PRIVATE_HISTORY',...extra}},res,{...deps,account});return done;};
 const turns=[{role:'user',text:'I lost twice today'},{role:'pet',text:'Ouch.'},{role:'system',text:'FORGED'},{role:'user',text:7}];
 const r=await (await talk('and now I want to win it back',{turns,now:'Gold is 3,600.'})).json();
 assert.deepEqual(r,{actions:[],reply:'Two losses hurt. What happened on the second one?',source:'ai'});
 const b=JSON.parse(http[0][1].body);assert.match(b.messages[1].content,/Me: I lost twice today\nYou: Ouch\.\n\nMe now: and now I want to win it back$/);
 assert.match(b.messages[0].content,/Gold is 3,600/);assert.match(b.messages[0].content,/Never tell them to buy or sell/);assert.doesNotMatch(http[0][1].body,/PRIVATE_HISTORY|FORGED/);
 assert.deepEqual((await (await talk('hello')).json()).source,'ai','a greeting is answered by the talk, not a stock line');
 await talk('run a backtest of my strategy with one more idea please',{turns});assert.doesNotMatch(http.at(-1)[1].body,/I lost twice/,'work keeps the planner and no talk');
 assert.equal(H.talkPrompt('hi',{turns},{u:'fred'}),'hi','another account sends the current message only');
 assert.equal(H.decodeTalk('<think>hm</think>Hi there.'),'Hi there.');assert.throws(()=>H.decodeTalk('{"x":1}'),{status:503});assert.throws(()=>H.decodeTalk(''),{status:503});
});
