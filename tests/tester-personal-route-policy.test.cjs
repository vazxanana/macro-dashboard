'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {plan,select}=require('../api/_tester-personal-routes');
const account={u:'owner'}, revision='a4c00692-3fcc-4a57-8d24-062f790b19ea', model='vendor/specific-paid-model', now=Date.UTC(2026,11,19);
const slot={slot:1,provider:'requesty',revision};
const approval={account:'owner',...slot,model,expires:'2026-12-21T00:00:00Z'};
const vars={TESTER_AI_CREDIT_FENCE:'on',TESTER_REQUESTY_MODEL:model,TESTER_REQUESTY_PAID_MODEL:model,
 TESTER_REQUESTY_USD_PER_MTOK_IN:'1',TESTER_REQUESTY_USD_PER_MTOK_OUT:'3'};
const bind=(rows,extra)=>({...vars,ASTRAEA_PERSONAL_PAID_APPROVALS:JSON.stringify(rows),...extra});
const unavailable={mode:'unavailable'};
test('no eligibility for unapproved, expired, duplicate, different model or cross-account revision',()=>{
 for(const rows of [[],[approval,approval],[{...approval,expires:'2026-12-18T00:00:00Z'}],[{...approval,expires:'2028-12-18T00:00:00Z'}],
  [{...approval,revision:'old'}],[{...approval,account:'fred'}],[{...approval,provider:'gemini'}],[{...approval,slot:2}],[{...approval,model:'vendor/new'}]]){
  assert.deepEqual(plan(bind(rows),account,slot,{now}),unavailable);
 }
 assert.deepEqual(plan(bind([approval]),account,slot,{now}),{mode:'priced',model});
 for(const extra of [{TESTER_AI:'off'},{ACADEMY_LLM_STOP:'on'},{TESTER_AI_CREDIT_FENCE:'off'},{TESTER_REQUESTY_PAID_MODEL:''},{TESTER_REQUESTY_USD_PER_MTOK_OUT:''}]){
  assert.deepEqual(plan(bind([approval],extra),account,slot,{now}),unavailable);
 }
});
test('bare managed names, policy aliases, free and automatic model IDs are rejected',()=>{
 for(const model of ['auto','gemma','policy/approved-name','openrouter/auto','vendor/foo:free','vendor/wide@router','google/gemma-4-31b-it','vendor/mod el']){
  const extra={TESTER_REQUESTY_MODEL:model,TESTER_REQUESTY_PAID_MODEL:model};
  assert.deepEqual(plan(bind([{...approval,model}],extra),account,slot,{now}),unavailable);
 }
});
test('an operator-configured zero-price OpenRouter route cannot be promoted to paid by a client',()=>{
 const e={...vars,TESTER_AI_PRIVATE_FREE:'openrouter',TESTER_OPENROUTER_FREE_MODEL:'fixture/zero:free'};
 const r=select(e,account,{...slot,provider:'openrouter'},'selected-only-fixture');
 assert.equal(r.selection.mode,'zero-price');
 assert.equal(r.routes.length,1);
 assert.equal(r.routes[0].ACADEMY_LLM_KEY,'selected-only-fixture');
 assert.equal(r.routes[0].ACADEMY_LLM_PAID_MODEL,'');
 assert.equal(e.testeropenrouter,undefined);
});
