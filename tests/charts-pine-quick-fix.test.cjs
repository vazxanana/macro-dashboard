'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../api/tester.js');
const memory=require('../api/_academy-store.js').memoryStore;
const env={TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'gemini,requesty',
 TESTER_GEMINI_API_KEY:'fake-gemini',TESTER_GEMINI_MODEL:'fixture-gemini',TESTER_GEMINI_PAID_MODEL:'fixture-gemini',
 TESTER_GEMINI_USD_PER_MTOK_IN:'0.1',TESTER_GEMINI_USD_PER_MTOK_OUT:'0.2',
 testerrequesty:'fake-requesty',TESTER_REQUESTY_MODEL:'fixture/model',TESTER_REQUESTY_PAID_MODEL:'fixture/model',
 TESTER_REQUESTY_USD_PER_MTOK_IN:'0.1',TESTER_REQUESTY_USD_PER_MTOK_OUT:'0.2'};
const source='//@version=6\nindicator("Fixture")\nplot(fixture_undefined)';
const body={action:'aiCode',operation:'debug',language:'pine',kind:'indicator',prompt:'Repair undefined value',source,shareSource:true,chartRepairProvider:'Google Gemini'};
const host='chart.fixture.invalid';
async function request(input,envOverride,headers,options={}){
 const out={setHeader(){},status(n){this.code=n;return this;},json(result){this.result=result;return this;}};
 const seen=[];
 await api.handle({method:'POST',headers:headers??{host,origin:'https://'+host},body:input},out,{env:envOverride??env,
  account:{u:'owner'},store:{},deps:{},draftStore:memory(),creditFence:{reserve:async()=>({state:'reserved'})},
  complete:async (req,deps)=>{seen.push([deps.env.ACADEMY_LLM_PROVIDER,JSON.parse(req.prompt).source]);return options.reply??{available:true,error:true,status:429};},...options.deps});
 return {out,seen};
}
test('chart repair shares only with the confirmed provider even on an unbilled rate limit',async()=>{
 const {out,seen}=await request(body);
 assert.equal(out.code,429);assert.deepEqual(seen,[['Google Gemini',source]]);
});
test('chart repair refuses mismatched provider, omitted origin, and unconsented or zero-price source',async()=>{
 for(const [input,options,headers,code] of [
  [{...body,chartRepairProvider:'Requesty'},null,null,409],
  [body,null,{host},403],
  [{...body,shareSource:false},null,null,400],
  [{...body,operation:'generate',source:undefined},null,null,400],
  [body,{...env,TESTER_AI_FUNDED_ROUTES:'',TESTER_AI_PRIVATE_FREE:'openrouter',testeropenrouter:'fake',TESTER_OPENROUTER_FREE_MODEL:'fixture/model:free'},null,409],
 ]){
  const r=await request(input,options,headers);
  assert.equal(r.out.code,code);assert.deepEqual(r.seen,[]);
 }
});

test('a funded route without an enabled, available reservation adapter never receives source',async()=>{
 for(const [environment,deps] of [[{...env,TESTER_AI_CREDIT_FENCE:'off'},{}],[env,{creditFence:undefined}],[env,{creditFence:{}}]]){
  const {out,seen}=await request(body,environment,null,{deps});
  assert.equal(out.code,503);assert.match(out.result.error,/No source was sent/);assert.deepEqual(seen,[]);
 }
});
test('a guarded synthetic repair returns a review-only draft that runs in the actual Pine interpreter',async()=>{
 const engine=require('../assets/ms-script.js');
 const candles=Array.from({length:64},(_,i)=>({time:1700000000+i*3600,open:100,high:102,low:99,close:101}));
 const fixed=source.replace('fixture_undefined','close');
 assert.throws(()=>engine.run('pine',source,candles),/Unknown name/);
 const {out,seen}=await request(body,null,null,{reply:{available:true,text:JSON.stringify({code:fixed,explanation:'Use the closing price.'})}});
 assert.equal(out.code,200);assert.equal(out.result.requiresReview,true);
 assert.equal(out.result.code,fixed);assert.deepEqual(seen,[['Google Gemini',source]]);
 const checked=engine.run('pine',out.result.code,candles);
 assert.deepEqual(checked.plots[0].v,Array(64).fill(101));
});
