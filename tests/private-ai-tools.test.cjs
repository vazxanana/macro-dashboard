'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {handle}=require('../api/tester.js');
const {memoryStore}=require('../api/_academy-store.js');
const model='fixture/private:free';
const base={SATURN_FREE_CHAT:'on',TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_PRIVATE_FREE:'openrouter',
 testeropenrouter:'private-only',TESTER_OPENROUTER_FREE_MODEL:model,TESTER_AI_FUNDED_ROUTES:'gemini',
 TESTER_GEMINI_API_KEY:'paid-unused',TESTER_GEMINI_MODEL:'priced',TESTER_GEMINI_PAID_MODEL:'priced',
 TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1'};
const headers={host:'test.invalid',origin:'https://test.invalid'};
function fixture({u='owner',budget='reserved',status=200,env=base}={}){
 const calls=[],amounts=[];
 async function send(body,reply,head=headers){
  const res={setHeader(){},status(n){this.n=n;return this;},json(x){this.x=x;return this;}};
  await handle({method:'POST',headers:head,body},res,{env,account:{u},deps:{},draftStore:memoryStore(),store:{},
   creditFence:{async reserve(_,usd){amounts.push(usd);return {state:budget};}},
   fetch:async(url,init)=>{
    const data=JSON.parse(init.body);calls.push({url,data,auth:init.headers.Authorization});
    return Response.json({model,usage:{prompt_tokens:50,completion_tokens:20,cost:0},choices:[{finish_reason:'stop',message:{content:JSON.stringify(reply)}}]},{status});
   }});
  return res;
 }
 return {send,calls,amounts};
}
const code={action:'aiCode',language:'pine',kind:'indicator',operation:'debug',prompt:'Fix plot',source:'plot(bad)',shareSource:true,shareWithFreeModel:true};
const chat={action:'hyperionPlan',prompt:'Explain a hypothetical testing design in your own words.',allowHostedChat:true,context:'DO_NOT_SEND'};
const review={action:'aiRunReview',evidence:{engine:'pine',candles:200,rated:2,unrated:1,holdout:1,averageR:.02,drawdownR:-2.35,trainingR:2,holdoutR:-2}};
test('native drafting, repairs and aggregate reviews use only the zero-price guarded route',async()=>{
 const f=fixture();
 const check=await f.send({action:'aiStatus'});
 assert.equal(check.x.sourceRepairProvider,'OpenRouter');
 for(const request of [code,{...code,shareWithFreeModel:undefined,chartRepairProvider:'OpenRouter'}]){
  const result=await f.send(request,{code:'plot(close)',explanation:'Corrected'});
  assert.equal(result.n,200);assert.equal(result.x.requiresReview,true);
 }
 assert.equal((await f.send(review,{checks:['missing-risk','train-holdout-gap']})).n,200);
 assert.equal((await f.send({action:'draft',prompt:'Create a moving average strategy'},{rule:'cross',p:{fast:9,slow:21},side:'long',stopK:1.5,targetR:3,riskPct:.25,maxBars:50})).n,200);
 assert.deepEqual(f.amounts,[0,0,0,0]);assert.equal(f.calls.length,4);
 for(const c of f.calls){
  assert.equal(c.url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(c.auth,'Bearer private-only');
  assert.equal(c.data.model,model);assert.equal(c.data.provider.zdr,true);assert.equal(c.data.provider.allow_fallbacks,false);
  assert.ok(Object.values(c.data.provider.max_price).every(v=>v===0));
 }
});
test('other companions require opt-in and can return text only, without transcript or backup',async()=>{
 for(const u of ['fred','macro']){
  const f=fixture({u});
  assert.equal((await f.send({...chat,allowHostedChat:false})).n,503);assert.equal(f.calls.length,0);
  assert.equal((await f.send(chat,{actions:[],reply:'Example'})).x.reply,'Example');
  assert.ok(!JSON.stringify(f.calls).includes('DO_NOT_SEND'));
  if(u!=='macro')assert.equal((await f.send(chat,{actions:[{type:'backtest'}]})).n,422);   // macro has full access since 25 Dec 2026
  const busy=fixture({u,status:429});await busy.send(chat,{});assert.equal(busy.calls.length,1);
 }
});
test('consent, same-origin and credit checks fail closed even with funded routes present',async()=>{
 const f=fixture();
 for(const req of [{...code,shareSource:false},{...code,shareWithFreeModel:false},{...code,operation:'verify',generatedBy:'OpenRouter'},{...review,evidence:{...review.evidence,market:'private'}}])
  assert.ok((await f.send(req)).n>=400);
 for(const req of [code,review,chat])assert.ok((await f.send(req,{},{})).n>=400);
 assert.equal(f.calls.length,0);
 for(const options of [{budget:'limit'},{env:{...base,TESTER_OPENROUTER_FREE_MODEL:'paid'}},{env:{...base,TESTER_AI_CREDIT_FENCE:'off'}},{env:{...base,ACADEMY_LLM_STOP:'on'}}]){
  const g=fixture(options);
  for(const req of [code,review,chat])assert.ok((await g.send(req)).n>=400);
  assert.equal(g.calls.length,0);
 }
});
