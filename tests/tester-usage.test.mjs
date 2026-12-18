import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {usage}=require('../api/_tester-usage.js');
const {memoryStore}=require('../api/_academy-store.js');
const LLM=require('../api/_academy-llm.js');
const api=require('../api/tester.js');
const env={TESTER_GEMINI_API_KEY:'fixture-secret',TESTER_GEMINI_MODEL:'fixture-model',TESTER_GEMINI_PAID_MODEL:'fixture-model',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1',TESTER_AI_DAILY_USD:'0.1',TESTER_AI_MONTHLY_USD:'1',TESTER_AI_MAX_CALLS_DAY:'5'};
const now=()=>Date.parse('2026-12-31T23:59:00Z');
function deps(usd=0,requests=0){const L=LLM.emptyLedger();L.days['2026-12-31']={usd,requests};L.months['2026-12']={usd,requests};L.total.usd=usd;return {now,draftStore:memoryStore({[LLM.COST_KEY]:L})};}
test('shared battery reads actual ledger and resets on UTC boundaries',async()=>{
 const d=deps(.06,2), before=d.draftStore.peek(LLM.COST_KEY);
 const r=await usage(env,d);
 assert.equal(r.state,'ready');assert.equal(r.percent,40);assert.equal(r.calls.remaining,3);
 assert.equal(r.dailyReset,'2027-01-01T00:00:00.000Z');assert.equal(r.monthlyReset,r.dailyReset);
 assert.deepEqual(d.draftStore.peek(LLM.COST_KEY),before);
 assert.ok(!JSON.stringify(r).includes('fixture-secret'));
});
test('tightest cap is displayed and exhausted allowance never resets lifetime',async()=>{
 const r=await usage({...env,ACADEMY_LLM_HARD_USD:'0.06'},deps(.06,2));
 assert.equal(r.state,'exhausted');assert.equal(r.percent,0);assert.equal(r.lifetime.remaining,0);
 const daily=await usage(env,deps(.02,5));assert.equal(daily.state,'exhausted');assert.equal(daily.percent,0);
});
test('effective global caps, disabled state and inaccessible storage',async()=>{
 const r=await usage({...env,ACADEMY_LLM_DAILY_USD:'0.05'},deps(.02,0));
 assert.equal(r.daily.limit,.05);
 assert.equal((await usage({...env,TESTER_AI:'off'},deps())).state,'disabled');
 const d=deps();d.draftStore.backend.read=async()=>{throw Error('unavailable')};
 await assert.rejects(usage(env,d));
});
test('usage endpoint remains private and same-origin',async()=>{
 const req={method:'POST',headers:{origin:'https://fixture.invalid',host:'fixture.invalid'},body:{action:'aiUsage'}};
 for(const [account,code] of [[null,401],[{u:'member'},404],[{u:'owner'},200]]){
  const res={setHeader(k,v){if(k==='Cache-Control')this.cache=v},status(n){this.code=n;return this},json(j){this.body=j;return this}};
  await api.handle(req,res,{...deps(),env,account,store:{get:async()=>({})},deps:{}});
  assert.equal(res.code,code);assert.equal(res.cache,'private, no-store');
 }
});

test('a configured free model neither raises limits nor overrides the paid-dollar battery',async()=>{
 const e={...env,TESTER_AI_MAX_CALLS_DAY:'250',testerrequesty:'fixture-r',TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it'};
 const r=await usage(e,deps(.04836,9));
 assert.equal(r.batteryBasis,'tightest-local-limit');assert.equal(r.percent,51);assert.equal(r.calls.remaining,241);
 const atLimit=await usage(e,deps(.1,10));assert.equal(atLimit.state,'exhausted');assert.equal(atLimit.percent,0);
 assert.equal((await usage({...e,TESTER_GEMINI_PAID_MODEL:undefined},deps())).state,'disabled');
});
