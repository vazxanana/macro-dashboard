'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {handle}=require('../api/tester.js');
const LLM=require('../api/_academy-llm.js');
const {memoryStore}=require('../api/_academy-store.js');
const env={TESTER_AI_PRIVATE_FREE:'openrouter',TESTER_OPENROUTER_FREE_MODEL:'vendor/model:free',
 TESTER_AI_CREDIT_FENCE:'on',testeropenrouter:'fixture-only'};
const generic='AI provider rate or quota limit reached. Local Energy does not measure provider quota. Try again later.';
async function run(source,{metered=false,status=429}={}){
 const res={setHeader(){},status(n){this.n=n;return this;},json(v){this.v=v;return this;}};
 const calls=[],reservations=[],transport=[];
 const env0=metered?{...env,TESTER_AI_PRIVATE_FREE:'',TESTER_AI_FUNDED_ROUTES:'openrouter',
  TESTER_OPENROUTER_MODEL:'vendor/model',TESTER_OPENROUTER_PAID_MODEL:'vendor/model',
  TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',TESTER_OPENROUTER_USD_PER_MTOK_OUT:'1'}:env;
 await handle({method:'POST',headers:{host:'fixture.invalid',origin:'https://fixture.invalid'},body:{
  action:'aiCode',operation:'generate',language:'pine',kind:'indicator',prompt:'Plot close.',
 }},res,{env:env0,account:{u:'owner'},deps:{},store:{},draftStore:memoryStore(),
  creditFence:{async reserve(_,usd){reservations.push(usd);return {state:'reserved'};}},
  complete:async(q,d)=>{
   const result=await LLM.complete(q,{...d,fetch:async(url,init)=>{
    calls.push({url,body:JSON.parse(init.body)});
    return Response.json({request_id:'private-id',error:{message:'private text',metadata:{
     limit_source:source,remedy_hint:'private hint',provider_name:'private provider',headers:{secret:'private header'},
    }}},{status,headers:{'request-id':'private request id'}});
   }});
   transport.push(result);
   return result;
  },
 });
 return {res,calls,reservations,transport};
}

test('the private zero-price lane labels only the two documented OpenRouter 429 sources',async()=>{
 for(const [source,kind,error] of [
  ['upstream_provider_shared_pool','upstream-capacity','The no-charge model is temporarily at capacity upstream. Try again later.'],
  ['openrouter_free_tier_per_minute','free-per-minute','OpenRouter’s free per-minute limit was reached. Wait a minute before trying again.'],
  ['openrouter_free_tier_daily',undefined,generic],
  ['unknown private marker',undefined,generic],
  [undefined,undefined,generic],
 ]){
  const {res,calls,reservations,transport}=await run(source);
  assert.equal(res.n,429);
  assert.deepEqual(res.v,{error});
  assert.equal(calls.length,1);
  assert.equal(calls[0].body.model,'vendor/model:free');
  assert.deepEqual(reservations,[0]);
  assert.equal(transport[0].attempts,1);
  assert.equal(transport[0].quotaRateLimit,kind);
  assert.equal(transport[0].requestId,undefined);
  assert.equal(transport[0].detail,undefined);
  assert.ok(!JSON.stringify(transport).includes('private'));
 }
});

test('metered inference and non-429 replies do not use no-charge labels',async()=>{
 const paid=await run('upstream_provider_shared_pool',{metered:true});
 assert.equal(paid.res.n,429);
 assert.deepEqual(paid.res.v,{error:generic});
 assert.equal(paid.calls.length,1);
 assert.equal(paid.transport[0].quotaRateLimit,undefined);
 assert.ok(paid.reservations[0]>0);
 const access=await run('openrouter_free_tier_per_minute',{status:403});
 assert.equal(access.res.n,503);
 assert.match(access.res.v.error,/authentication or access/);
 assert.equal(access.transport[0].quotaRateLimit,undefined);
});
