import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),L=require('../api/_academy-llm.js'),{memoryStore}=require('../api/_academy-store.js');
const model='stable-model',url='https://openrouter.ai/api/v1/chat/completions';
const paid={testeropenrouter:'fixture', ACADEMY_LLM_KEY:'fixture',ACADEMY_LLM_MODEL:model,ACADEMY_LLM_URL:url,ACADEMY_LLM_PAID_MODEL:model,ACADEMY_LLM_PAID_URL:url,ACADEMY_LLM_USD_PER_MTOK_IN:'0.01',ACADEMY_LLM_USD_PER_MTOK_OUT:'0.1'};
test('all shared chat and stream adapters reject free, ambiguous, mismatched and unpriced routes before fetch and ledger',async()=>{
 let calls=0,writes=0;
 const store={get(){throw Error('looked up paid data');},update(){writes++;}},fetch=()=>{calls++;throw Error('network attempted');};
 for(const overrides of [
  {ACADEMY_LLM_KEY:'different-from-supplied-key'},
  {ACADEMY_LLM_URL:'https://169.254.169.254/chat',ACADEMY_LLM_PAID_URL:'https://169.254.169.254/chat'},
  {ACADEMY_LLM_URL:'https://api.openai.com/v1/chat/completions',ACADEMY_LLM_PAID_URL:'https://api.openai.com/v1/chat/completions'},
  {ACADEMY_LLM_URL:'https://openrouter.ai/api/v1/chat/completions?extra=1',ACADEMY_LLM_PAID_URL:'https://openrouter.ai/api/v1/chat/completions?extra=1'},
  {ACADEMY_LLM_URL:'https://different.invalid/chat',ACADEMY_LLM_PAID_URL:'https://different.invalid/chat'},
  {ACADEMY_LLM_PAID_MODEL:''},{ACADEMY_LLM_PAID_URL:'https://different.invalid/chat'},
  {ACADEMY_LLM_USD_PER_MTOK_IN:'0',ACADEMY_LLM_USD_PER_MTOK_OUT:'0'},
  {ACADEMY_LLM_USD_PER_MTOK_IN:''},
  {ACADEMY_LLM_MODEL:'openrouter/free',ACADEMY_LLM_PAID_MODEL:'openrouter/free'},
  {ACADEMY_LLM_MODEL:'openrouter/auto',ACADEMY_LLM_PAID_MODEL:'openrouter/auto'},
  {ACADEMY_LLM_MODEL:'google/foo:free',ACADEMY_LLM_PAID_MODEL:'google/foo:free'},
  {ACADEMY_LLM_URL:'https://workers-ai.invalid/chat',ACADEMY_LLM_PAID_URL:'https://workers-ai.invalid/chat'},
  {ACADEMY_LLM_URL:'https://router.requesty.ai/v1/chat/completions',ACADEMY_LLM_PAID_URL:'https://router.requesty.ai/v1/chat/completions',ACADEMY_LLM_MODEL:'google/gemma-4-31b-it',ACADEMY_LLM_PAID_MODEL:'google/gemma-4-31b-it'}
 ]){
  const env={...paid,...overrides};
  assert.equal(L.config(env).enabled,false);
  for(const f of [L.complete,L.stream])assert.equal((await f({prompt:'fixture'},{env,store,fetch})).available,false);
 }
 assert.equal(calls,0);assert.equal(writes,0);
});
test('one approved paid call pins the model, strips model fallbacks, and never follows redirects',async()=>{
 const endpoint='https://openrouter.ai/api/v1/chat/completions';
 const env={...paid,ACADEMY_LLM_URL:endpoint,ACADEMY_LLM_PAID_URL:endpoint,ACADEMY_LLM_BODY:'{"models":["openrouter/free"],"fallbacks":["free"],"route":"fallback","provider":{"allow_fallbacks":true}}'};
 let calls=0;
 const r=await L.complete({prompt:'fixture'},{env,store:memoryStore(),fetch:async(u,init)=>{
   calls++;assert.equal(u,endpoint);assert.equal(init.redirect,'manual');
   const b=JSON.parse(init.body);assert.equal(b.model,model);assert.equal(b.provider.allow_fallbacks,false);assert.equal(b.models,undefined);assert.equal(b.route,undefined);assert.equal(b.fallbacks,undefined);
   return new Response(null,{status:307,headers:{location:'https://another.invalid/'}});
 }});
 assert.equal(calls,1);assert.equal(r.status,307);assert.ok(r.error);
});
