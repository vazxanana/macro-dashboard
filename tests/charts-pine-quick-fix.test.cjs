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
async function request(input,envOverride,headers){
 const out={setHeader(){},status(n){this.code=n;return this;},json(result){this.result=result;return this;}};
 const seen=[];
 await api.handle({method:'POST',headers:headers??{host,origin:'https://'+host},body:input},out,{env:envOverride??env,
  account:{u:'owner'},store:{},deps:{},draftStore:memory(),creditFence:{reserve:async()=>({state:'reserved'})},
  complete:async (req,deps)=>{seen.push([deps.env.ACADEMY_LLM_PROVIDER,JSON.parse(req.prompt).source]);return {available:true,error:true,status:429};}});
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
