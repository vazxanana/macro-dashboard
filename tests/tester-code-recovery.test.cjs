'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {code}=require('../api/_tester-code');
const LLM=require('../api/_academy-llm');
const {memoryStore}=require('../api/_academy-store');
const MS=require('../assets/ms-script');
const env={TESTER_GEMINI_API_KEY:'fixture-g',TESTER_GEMINI_MODEL:'fixture-g-model',testerrequesty:'fixture-r',TESTER_REQUESTY_MODEL:'fixture-r-model',TESTER_GEMINI_USD_PER_MTOK_IN:'0',TESTER_GEMINI_USD_PER_MTOK_OUT:'0',TESTER_REQUESTY_USD_PER_MTOK_IN:'0',TESTER_REQUESTY_USD_PER_MTOK_OUT:'0'};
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
  const ledger=await store.get('cost.json',{});assert.equal(ledger.total.requests,1);assert.equal(ledger.total.usd,0);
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
test('billed empty output never triggers another provider even on a zero-price configuration',async()=>{
 const {seen,deps}=setup([{body:{choices:[{message:{content:''},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1}}}]),r=record();
 await code(sample,env,r,deps);assert.equal(r.statusCode,503);assert.equal(seen.length,1);
});
test('free-only code generation cannot contact an incorrectly zero-priced or paid route',async()=>{
 const {seen,deps,store}=setup([{status:429,body:{error:{message:'free quota'}}},{body:valid}]),r=record();
 await code({...sample,freeOnly:true},{...env,TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it',testeropenrouter:'fixture-o',TESTER_OPENROUTER_MODEL:'openrouter/free'},r,deps);
 assert.equal(r.statusCode,200);assert.equal(r.body.provider,'OpenRouter');assert.equal(r.body.requiresReview,true);
 assert.deepEqual(seen.map(x=>x.host),['router.requesty.ai','openrouter.ai']);
 const ledger=await store.get('cost.json',{});assert.equal(ledger.total.usd,0);
});
test('free-only rejects missing published routes or nonzero operator prices without any request',async()=>{
 for(const e of [env,{...env,TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it',TESTER_REQUESTY_USD_PER_MTOK_OUT:'1'}]){
  const {seen,deps}=setup([]),r=record();await code({...sample,freeOnly:true},e,r,deps);assert.equal(r.statusCode,503);assert.match(r.body.error,/No paid provider was contacted/);assert.equal(seen.length,0);
 }
});
