import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {configurations}=require('../api/_tester-providers.js');
const L=require('../api/_academy-llm.js');
const env={TESTER_GEMINI_API_KEY:'fixture-g',TESTER_GEMINI_MODEL:'fixture-g-model',TESTER_GEMINI_PAID_MODEL:'fixture-g-model',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1',testernvidia:'fixture-n',TESTER_NVIDIA_MODEL:'fixture-n-model',TESTER_NVIDIA_PAID_MODEL:'fixture-n-model',TESTER_NVIDIA_USD_PER_MTOK_IN:'1',TESTER_NVIDIA_USD_PER_MTOK_OUT:'1',testeropenrouter:'fixture-o',TESTER_OPENROUTER_MODEL:'fixture-o-model',TESTER_OPENROUTER_PAID_MODEL:'fixture-o-model',TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',TESTER_OPENROUTER_USD_PER_MTOK_OUT:'1',testerrequesty:'fixture-r',TESTER_REQUESTY_MODEL:'fixture-r-model',TESTER_REQUESTY_PAID_MODEL:'fixture-r-model',TESTER_REQUESTY_USD_PER_MTOK_IN:'1',TESTER_REQUESTY_USD_PER_MTOK_OUT:'1',ACADEMY_LLM_KEY:'unrelated',ACADEMY_LLM_URL:'https://untrusted.invalid',ACADEMY_LLM_HEADERS:'{"X-Unrelated":"secret"}'};
test('four provider secrets are routed to fixed corresponding hosts',()=>{
 const cs=configurations(env).map(L.config);
 assert.deepEqual(cs.map(c=>c.key),['fixture-g','fixture-r','fixture-n','fixture-o']);
 assert.deepEqual(cs.map(c=>new URL(c.url).hostname),['generativelanguage.googleapis.com','router.requesty.ai','integrate.api.nvidia.com','openrouter.ai']);
 for(const c of cs){assert.deepEqual(c.extra,{});assert.equal(c.retries,0);const r=L._t.request(c,{system:'test',prompt:'test',maxOut:1200});assert.equal(r.headers.Authorization,'Bearer '+c.key);assert.equal(JSON.parse(r.body).model,c.model);}
});
test('routing is disabled without explicit model and respects provider selector and kill switch',()=>{
 assert.deepEqual(configurations({...env,TESTER_AI:'off'}),[]);
 assert.deepEqual(configurations({testernvidia:'fixture'}),[]);
 assert.equal(configurations({...env,TESTER_AI_PROVIDER:'requesty'}).length,1);
 assert.deepEqual(configurations({...env,TESTER_AI_PROVIDER:'unknown'}),[]);
 assert.equal(L.config(configurations({...env,ACADEMY_LLM_STOP:'1'})[0]).stop,true);
});

test('free and unverified routes are ineligible on every Astraea surface',()=>{
 const e={...env,TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it',TESTER_REQUESTY_PAID_MODEL:'google/gemma-4-31b-it',
  TESTER_OPENROUTER_MODEL:'openrouter/free',TESTER_OPENROUTER_PAID_MODEL:'openrouter/free',
  TESTER_NVIDIA_USD_PER_MTOK_IN:'0',TESTER_NVIDIA_USD_PER_MTOK_OUT:'0',TESTER_AI_FREE_FIRST:'on'};
 const routes=configurations(e);
 assert.deepEqual(routes.map(x=>x.ACADEMY_LLM_PROVIDER),['Google Gemini']);
 assert.equal(routes[0].TESTER_AI_MAX_CALLS_DAY,'50');
 assert.equal(routes[0].ACADEMY_LLM_PAID_MODEL,routes[0].ACADEMY_LLM_MODEL);
 assert.equal(routes[0].ACADEMY_LLM_PAID_URL,routes[0].ACADEMY_LLM_URL);
 assert.equal(configurations({...e,TESTER_AI_MAX_CALLS_DAY:'12'})[0].TESTER_AI_MAX_CALLS_DAY,'12');
 assert.deepEqual(configurations({...e,TESTER_GEMINI_PAID_MODEL:'different'}),[]);
});

test('credit fence routes only explicitly approved funded paid providers; no Academy fallback',()=>{
 const {testerConfig,enabled}=require('../api/_tester-draft.js');
 const fenced={...env,TESTER_AI:'on',TESTER_AI_CREDIT_FENCE:'on'};
 assert.deepEqual(configurations(fenced),[]);
 assert.deepEqual(configurations({...fenced,TESTER_AI_FUNDED_ROUTES:'gemini,unknown'}),[]);
 assert.deepEqual(configurations({...fenced,TESTER_AI_FUNDED_ROUTES:'gemini',TESTER_AI_PROVIDER:'openrouter'}),[]);
 assert.deepEqual(configurations({...fenced,TESTER_AI_FUNDED_ROUTES:'requesty, openrouter'}).map(x=>x.ACADEMY_LLM_PROVIDER),['Requesty','OpenRouter']);
 assert.equal(testerConfig({TESTER_AI:'on',TESTER_AI_CREDIT_FENCE:'on',ACADEMY_LLM_KEY:'should-not-fallback'}).TESTER_AI,'off');
 assert.equal(enabled(fenced),false);
});
