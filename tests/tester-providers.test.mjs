import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {configurations}=require('../api/_tester-providers.js');
const L=require('../api/_academy-llm.js');
const env={TESTER_GEMINI_API_KEY:'fixture-g',TESTER_GEMINI_MODEL:'fixture-g-model',testernvidia:'fixture-n',TESTER_NVIDIA_MODEL:'fixture-n-model',testeropenrouter:'fixture-o',TESTER_OPENROUTER_MODEL:'fixture-o-model',testerrequesty:'fixture-r',TESTER_REQUESTY_MODEL:'fixture-r-model',ACADEMY_LLM_KEY:'unrelated',ACADEMY_LLM_URL:'https://untrusted.invalid',ACADEMY_LLM_HEADERS:'{"X-Unrelated":"secret"}'};
test('four provider secrets are routed to fixed corresponding hosts',()=>{
 const cs=configurations(env).map(L.config);
 assert.deepEqual(cs.map(c=>c.key),['fixture-g','fixture-n','fixture-o','fixture-r']);
 assert.deepEqual(cs.map(c=>new URL(c.url).hostname),['generativelanguage.googleapis.com','integrate.api.nvidia.com','openrouter.ai','router.requesty.ai']);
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
