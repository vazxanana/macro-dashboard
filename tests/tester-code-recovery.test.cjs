'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {code}=require('../api/_tester-code');
const {configurations,paidCodeConfigurations}=require('../api/_tester-providers');
const LLM=require('../api/_academy-llm');
const {memoryStore}=require('../api/_academy-store');
const MS=require('../assets/ms-script');
const env={TESTER_GEMINI_API_KEY:'fixture-g',TESTER_GEMINI_MODEL:'fixture-g-model',testerrequesty:'fixture-r',TESTER_REQUESTY_MODEL:'fixture-r-model',TESTER_GEMINI_PAID_MODEL:'fixture-g-model',TESTER_REQUESTY_PAID_MODEL:'fixture-r-model',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1',TESTER_REQUESTY_USD_PER_MTOK_IN:'1',TESTER_REQUESTY_USD_PER_MTOK_OUT:'1'};
const sample={operation:'generate',language:'pine',kind:'strategy',prompt:'Map market structure and trade supply and demand'};
const answer='//@version=6\nstrategy("Fixture")\nplot(close)';
const record=()=>({statusCode:null,body:null,status(n){this.statusCode=n;return this},json(body){this.body=body;return this}});
const setup=(responses)=>{
 const seen=[],store=memoryStore();
 const complete=(q,d)=>LLM.complete(q,{...d,fetch:async(url,req)=>{
  seen.push({host:new URL(url).hostname,auth:req.headers.Authorization,body:JSON.parse(req.body)});
  const {status=200,body}=responses.shift();
  return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
 }});
 return {seen,store,deps:{draftStore:store,complete}};
};
const valid={choices:[{message:{content:JSON.stringify({code:answer,explanation:'Fixture response; review required.'})},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:10}};
test('actual adapter routes credential/model/credit failure to another fixed provider and returns a review-only runnable draft',async()=>{
 for(const status of [401,402,404]){
  const {seen,deps,store}=setup([{status,body:{error:{message:'fixture rejected'}}},{body:valid}]),r=record();
  await code(sample,env,r,deps);
  assert.equal(r.statusCode,200);assert.equal(r.body.provider,'Requesty');assert.equal(r.body.requiresReview,true);
  assert.deepEqual(seen.map(x=>[x.host,x.auth]),[['generativelanguage.googleapis.com','Bearer fixture-g'],['router.requesty.ai','Bearer fixture-r']]);
  assert.equal(seen[0].body.messages[0].content.includes('prefer v6 syntax'),true);
  assert.equal(MS.run('pine',r.body.code,Array.from({length:5},(_,i)=>({time:1700000000+60*i,open:1,high:1,low:1,close:1}))).plots[0].v[0],1);
  const ledger=await store.get('cost.json',{});assert.equal(ledger.total.requests,1);assert.equal(ledger.total.usd,0.00002);
 }
});
test('source-bearing request does not try another provider on authentication failure; no raw error or token surfaces',async()=>{
 const {seen,deps}=setup([{status:401,body:{error:{message:'fixture-g secret diagnostic'}}}]),r=record();
 await code({...sample,operation:'review',source:answer,shareSource:true},env,r,deps);
 assert.equal(r.statusCode,503);assert.equal(seen.length,1);assert.match(r.body.error,/authentication or access/);assert.doesNotMatch(r.body.error,/fixture-g|secret diagnostic/);
});
test('rejected provider credit is distinguished from local energy; content denial stays fail closed',async()=>{
 for(const [status,pattern] of [[402,/insufficient provider credits/],[403,/authentication or access/],[404,/endpoint or model/]]){
  const {seen,deps}=setup([{status,body:{error:{message:'never expose this'}}}]),r=record();
  await code(sample,{...env,TESTER_AI_PROVIDER:'gemini'},r,deps);
  assert.equal(r.statusCode,503);assert.equal(seen.length,1);assert.match(r.body.error,pattern);assert.doesNotMatch(r.body.error,/never expose/);
 }
});
test('billed empty output never triggers another provider on a paid configuration',async()=>{
 const {seen,deps}=setup([{body:{choices:[{message:{content:''},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1}}}]),r=record();
 await code(sample,env,r,deps);assert.equal(r.statusCode,503);assert.equal(seen.length,1);
});
test('crafted free-only code requests fail before contacting any provider',async()=>{
 for(const operation of ['generate','modify','debug','convert','review','verify']){
  const {seen,deps}=setup([]),r=record();
  await code({...sample,operation,source:answer,shareSource:true,generatedBy:'Requesty',freeOnly:true},env,r,deps);
  assert.equal(r.statusCode,400);
  assert.match(r.body.error,/paid models only/);assert.equal(seen.length,0);
 }
});
test('paid billing policy applies to the shared configuration as well as code',()=>{
 const ambiguous={...env,TESTER_GEMINI_PAID_MODEL:undefined,TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it',TESTER_REQUESTY_PAID_MODEL:'google/gemma-4-31b-it',
   testeropenrouter:'fixture-o',TESTER_OPENROUTER_MODEL:'openrouter/free',TESTER_OPENROUTER_PAID_MODEL:'openrouter/free',TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',TESTER_OPENROUTER_USD_PER_MTOK_OUT:'1'};
 assert.equal(configurations(ambiguous).length,0);assert.equal(paidCodeConfigurations(ambiguous).length,0);
 for(const x of [{TESTER_GEMINI_PAID_MODEL:'wrong'},{TESTER_GEMINI_PAID_MODEL:undefined},
  {TESTER_GEMINI_USD_PER_MTOK_IN:undefined},{TESTER_GEMINI_USD_PER_MTOK_OUT:'0',TESTER_GEMINI_USD_PER_MTOK_IN:'0'}]){
  assert.equal(paidCodeConfigurations({...env,...x,TESTER_AI_PROVIDER:'gemini'}).length,0);
 }
 assert.equal(paidCodeConfigurations({...env,TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'requesty'})[0]?.ACADEMY_LLM_PROVIDER,'Requesty');
 assert.equal(paidCodeConfigurations({...env,TESTER_AI:'off'}).length,0);
});
test('explicit paid-route rejection cannot fall back to a free route or local starter',async()=>{
 const eligible={...env,TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it',TESTER_REQUESTY_PAID_MODEL:'google/gemma-4-31b-it'};
 for(const status of [401,402,404,429,503]){
  const {seen,deps}=setup([{status,body:{error:{message:'fixture'}}}]),r=record();
  await code({...sample,prompt:'make a BOS indicator',kind:'indicator'},eligible,r,deps);
  assert.equal(r.statusCode,status===429?429:503);assert.equal(seen.length,1);
  assert.equal(seen[0].host,'generativelanguage.googleapis.com');assert.equal(r.body.code,undefined);
 }
 const {seen,deps}=setup([]),r=record();
 await code({...sample,prompt:'make a BOS indicator',kind:'indicator'},{...eligible,TESTER_AI_PROVIDER:'requesty'},r,deps);
 assert.equal(r.statusCode,503);assert.match(r.body.error,/No approved paid/);assert.equal(seen.length,0);assert.equal(r.body.source,undefined);
});
test('manual retry recovers from malformed successful output; only accepted drafts are cached',async()=>{
 const malformed={choices:[{message:{content:'{"code":"unfinished"'},finish_reason:'stop'}],usage:valid.usage};
 const {seen,deps,store}=setup([{body:malformed},{body:valid}]);
 const r1=record(),r2=record(),r3=record();
 await code(sample,env,r1,deps);
 assert.equal(r1.statusCode,422);
 assert.deepEqual((await store.get(LLM.CACHE_KEY,{rows:[]})).rows,[]);
 assert.equal(seen.length,1);
 await code(sample,env,r2,deps);
 await code(sample,env,r3,deps);
 assert.equal(r2.statusCode,200);assert.deepEqual(r3.body,r2.body);
 assert.equal(seen.length,2);
 const ledger=await store.get(LLM.COST_KEY,{});
 assert.equal(ledger.total.requests,2);assert.equal(ledger.total.cacheHits,1);
});
test('existing malformed cache row cannot poison another attempt',async()=>{
 const {seen,deps,store}=setup([{body:valid},{body:valid}]);
 await code(sample,env,record(),deps);
 await store.update(LLM.CACHE_KEY,{},x=>({...x,rows:x.rows.map(row=>({...row,text:'{"code":"","explanation":"bad fixture"}'}))}));
 const r=record();await code(sample,env,r,deps);
 assert.equal(r.statusCode,200);assert.equal(seen.length,2);
 assert.equal((await store.get(LLM.CACHE_KEY,{})).rows.length,1);
});
test('source-bearing reviews neither cache nor coalesce and refusals are never displayed',async()=>{
 const refused={choices:[{message:{content:JSON.stringify({code:answer,explanation:'hidden provider text'}),refusal:'sensitive fixture'},finish_reason:'content_filter'}],usage:valid.usage};
 const {seen,deps,store}=setup([{body:refused},{body:valid},{body:valid}]);
 const review={...sample,operation:'review',source:answer,shareSource:true};
 const r1=record(),r2=record(),r3=record();
 await code(review,env,r1,deps);
 assert.equal(r1.statusCode,422);assert.match(r1.body.error,/declined/);assert.doesNotMatch(JSON.stringify(r1.body),/sensitive|hidden/);
 await Promise.all([code(review,env,r2,deps),code(review,env,r3,deps)]);
 assert.equal(r2.statusCode,200);assert.equal(r3.statusCode,200);assert.equal(seen.length,3);
 assert.deepEqual((await store.get(LLM.CACHE_KEY,{rows:[]})).rows,[]);
});
test('timeout on the exact strategy prompt sends no second provider call and never returns a local starter',async()=>{
 const exact={...sample,prompt:'market structure mapping and trade supply and demand'};
 for(const phase of ['headers','body']){
  const res=record(),store=memoryStore(),calls=[];
  const complete=(q,d)=>LLM.complete(q,{...d,fetch:async url=>{
    calls.push(url);
    const slow=()=>{throw new DOMException('private fixture detail','TimeoutError');};
    if(phase==='headers')return slow();
    return {ok:true,status:200,json:slow};
  }});
  await code(exact,env,res,{draftStore:store,complete});
  assert.equal(res.statusCode,503);assert.equal(res.body.source,undefined);assert.equal(res.body.code,undefined);
  assert.match(res.body.error,phase==='body'?/started responding but timed out/:/did not respond before the timeout/);
  assert.match(res.body.error,/No automatic provider retry/);
  assert.doesNotMatch(res.body.error,/private fixture detail/);assert.equal(calls.length,1);
  const ledger=await store.get(LLM.COST_KEY,{});
  assert.equal(ledger.total.requests,1);assert.equal(ledger.total.unconfirmed,1);
 }
});
test('a custom strategy request is not replaced with the fixed starter and errors stay actionable',async()=>{
 const seen=[],r=record();
 await code({...sample,prompt:'market structure mapping and trade supply and demand with a 15m filter'},env,r,
  {draftStore:memoryStore(),complete:(q,d)=>LLM.complete(q,{...d,fetch:async url=>{seen.push(url);return new Response('bad json',{status:200});}})});
 assert.equal(r.statusCode,503);assert.match(r.body.error,/unreadable reply/);assert.equal(seen.length,1);assert.equal(r.body.code,undefined);
});

test('paid code cannot reuse any historical pre-policy cache but still caches accepted paid drafts',async()=>{
 const store=memoryStore();let paidFetches=0,oldFetches=0;
 const prior={...valid,choices:[{...valid.choices[0],message:{content:JSON.stringify({code:answer,explanation:'legacy cache fixture'})}}]};
 const accepted={...valid,choices:[{...valid.choices[0],message:{content:JSON.stringify({code:answer,explanation:'paid cache fixture'})}}]};
 const deps={draftStore:store,complete:async(q,d)=>{
  if((await store.get(LLM.CACHE_KEY,{rows:[]})).rows.length===0){
   const {cacheScope,...oldRequest}=q;assert.equal(cacheScope,'astraea-paid-code-v1');
   await LLM.complete(oldRequest,{...d,fetch:async()=>{oldFetches++;return new Response(JSON.stringify(prior));}});
  }
  return LLM.complete(q,{...d,fetch:async()=>{paidFetches++;return new Response(JSON.stringify(accepted));}});
 }};
 for(let i=0;i<2;i++){
  const r=record();await code(sample,env,r,deps);
  assert.equal(r.statusCode,200);assert.equal(r.body.explanation,'paid cache fixture');
 }
 assert.equal(oldFetches,1);assert.equal(paidFetches,1);
});

test('code and native drafting both honor paid attestation, global stop and limits',()=>{
 const {enabled}=require('../api/_tester-code');
 assert.equal(enabled(env),true);
 assert.equal(enabled({...env,ACADEMY_LLM_STOP:'1'}),false);
 assert.equal(enabled({...env,TESTER_AI_DAILY_USD:'0'}),false);
 const onlyUnverified={...env,TESTER_GEMINI_PAID_MODEL:undefined,TESTER_REQUESTY_PAID_MODEL:undefined};
 assert.equal(require('../api/_tester-draft').enabled(onlyUnverified),false);
 assert.equal(enabled(onlyUnverified),false);
});

test('paid OpenRouter can serve code only after reservation; no free providers or denial bypass',async()=>{
 const eligible={...env,TESTER_AI_PROVIDER:'openrouter',testeropenrouter:'fixture-paid-o',TESTER_OPENROUTER_MODEL:'fixture/paid-capable',
  TESTER_OPENROUTER_PAID_MODEL:'fixture/paid-capable',TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',
  TESTER_OPENROUTER_USD_PER_MTOK_OUT:'2',TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'openrouter'};
 const {seen,deps}=setup([{body:valid}]);
 const refused=record();await code(sample,eligible,refused,{...deps,creditFence:{reserve:async()=>({state:'unavailable'})}});
 assert.equal(refused.statusCode,503);assert.match(refused.body.error,/credit guard is unavailable/);assert.equal(seen.length,0);
 const accepted=record(),locks=[];
 await code(sample,eligible,accepted,{...deps,creditFence:{reserve:async(route,usd)=>{locks.push([route.ACADEMY_LLM_MODEL,usd]);return {state:'reserved'};}}});
 assert.equal(accepted.statusCode,200);assert.equal(accepted.body.provider,'OpenRouter');
 assert.equal(locks.length,1);assert.equal(locks[0][0],'fixture/paid-capable');assert.ok(locks[0][1]>0);
 assert.equal(seen.length,1);assert.equal(seen[0].host,'openrouter.ai');
});
