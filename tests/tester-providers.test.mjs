import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {configurations}=require('../api/_tester-providers.js');
const L=require('../api/_academy-llm.js');
const env={TESTER_GEMINI_API_KEY:'fixture-g',TESTER_GEMINI_MODEL:'fixture-g-model',testernvidia:'fixture-n',TESTER_NVIDIA_MODEL:'fixture-n-model',testeropenrouter:'fixture-o',TESTER_OPENROUTER_MODEL:'fixture-o-model',testerrequesty:'fixture-r',TESTER_REQUESTY_MODEL:'fixture-r-model',ACADEMY_LLM_KEY:'unrelated',ACADEMY_LLM_URL:'https://untrusted.invalid',ACADEMY_LLM_HEADERS:'{"X-Unrelated":"secret"}'};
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

test('explicit free-first price configuration is stable and opt-in',()=>{
 const e={...env,TESTER_NVIDIA_USD_PER_MTOK_IN:'0',TESTER_NVIDIA_USD_PER_MTOK_OUT:'0'};
 assert.equal(configurations(e)[0].ACADEMY_LLM_PROVIDER,'Google Gemini');
 assert.equal(configurations({...e,TESTER_AI_FREE_FIRST:'on'})[0].ACADEMY_LLM_PROVIDER,'NVIDIA');
});

test('published free routes receive zero reservation pricing and 250 shared local calls without raising paid caps',()=>{
 const e={...env,TESTER_REQUESTY_MODEL:'google/gemma-4-31b-it',TESTER_OPENROUTER_MODEL:'openrouter/free'};
 const r=configurations(e);
 assert.deepEqual(r.map(x=>x.ACADEMY_LLM_PROVIDER),['Requesty','OpenRouter','Google Gemini','NVIDIA']);
 assert.deepEqual(r.slice(0,2).map(x=>[L.config(x).inPrice,L.config(x).outPrice]),[[0,0],[0,0]]);
 assert.equal(r[0].TESTER_AI_MAX_CALLS_DAY,'250');
 assert.equal(r[0].TESTER_AI_DAILY_USD,'0.10');
 assert.equal(r[0].TESTER_AI_MONTHLY_USD,'1');
 assert.equal(configurations({...e,TESTER_AI_MAX_CALLS_DAY:'12'})[0].TESTER_AI_MAX_CALLS_DAY,'12');
 assert.equal(configurations({...e,TESTER_REQUESTY_USD_PER_MTOK_IN:'10'})[0].ACADEMY_LLM_PROVIDER,'OpenRouter');
});


test('credit fence routes only explicitly approved free or funded providers; no Academy fallback',()=>{
 const {testerConfig,enabled}=require('../api/_tester-draft.js');
 const fenced={...env,TESTER_AI:'on',TESTER_AI_CREDIT_FENCE:'on'};
 assert.deepEqual(configurations(fenced),[]);
 assert.deepEqual(configurations({...fenced,TESTER_AI_FUNDED_ROUTES:'gemini,unknown'}),[]);
 assert.deepEqual(configurations({...fenced,TESTER_AI_FUNDED_ROUTES:'gemini',TESTER_AI_PROVIDER:'openrouter'}),[]);
 assert.deepEqual(configurations({...fenced,TESTER_AI_FUNDED_ROUTES:'requesty, openrouter'}).map(x=>x.ACADEMY_LLM_PROVIDER),['Requesty','OpenRouter']);
 assert.equal(testerConfig({TESTER_AI:'on',TESTER_AI_CREDIT_FENCE:'on',ACADEMY_LLM_KEY:'should-not-fallback'}).TESTER_AI,'off');
 assert.equal(enabled(fenced),false);
});
