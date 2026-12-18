import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {probe,handle}=require('../api/_tester-live-probe.js');
const guard=require('../api/_guard.js');
const env={TESTER_GEMINI_API_KEY:'fake-gemini-key',TESTER_GEMINI_MODEL:'test-model',TESTER_GEMINI_PAID_MODEL:'test-model',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1',testernvidia:'fake-nvidia-key',TESTER_NVIDIA_MODEL:'test-model',TESTER_NVIDIA_PAID_MODEL:'test-model',TESTER_NVIDIA_USD_PER_MTOK_IN:'1',TESTER_NVIDIA_USD_PER_MTOK_OUT:'1',ATHOS_PROBE_TOKEN:'operator-test-secret',ATHOS_PROBE_EXPIRES_MS:String(Date.now()+600000)};
const response=()=>({setHeader(){},status(s){this.code=s;return this},json(x){this.data=x;return this}});
test('fixed synthetic prompts are fresh, bounded, and use the shared ledger with real secondary routing',async()=>{
 const calls=[],store={};
 const r=await probe(env,{draftStore:store,complete:async(q,d)=>{calls.push([q,d]);return {available:true,text:'OK'}}});
 assert.equal(r.passed,true);assert.equal(r.fallback.passed,true);
 assert.equal(calls.length,3);
 assert.ok(calls.every(([q,d])=>q.fresh&&q.maxTokens<=128&&d.store===store&&d.env.ACADEMY_LLM_DAILY_USD==='0.05'));
 assert.equal(calls[2][1].env.ACADEMY_LLM_PROVIDER,'NVIDIA');
 assert.ok(!JSON.stringify(r).includes('fake-'));
});
test('failure, fake/cache, budget and kill switch cannot be labelled verified',async()=>{
 for(const a of [{text:'OK',fake:true},{text:'OK',cached:true},{skipped:'budget'},{error:'fake-gemini-key',status:401}]){
  const r=await probe(env,{draftStore:{},complete:async()=>a});assert.equal(r.passed,false);assert.ok(!JSON.stringify(r).includes('fake-'));
 }
 let n=0;
 const r=await probe({...env,ACADEMY_LLM_STOP:'1'},{draftStore:{},complete:async()=>{n++;}});
 assert.equal(r.passed,false);assert.equal(n,0);
});
test('operator probe is POST-only, authenticated, and rate limited',async()=>{
 guard._reset();
 const d={draftStore:{},complete:async()=>({text:'OK'})};
 const get=response();await handle({method:'GET',headers:{authorization:'Bearer operator-test-secret'}},get,env,d);assert.equal(get.code,405);
 const unauth=response();await handle({method:'POST',headers:{}},unauth,env,d);assert.equal(unauth.code,404);
 const expired=response();await handle({method:'POST',headers:{authorization:'Bearer operator-test-secret'}},expired,{...env,ATHOS_PROBE_EXPIRES_MS:'1'},d);assert.equal(expired.code,404);
 const auth=response();await handle({method:'POST',headers:{authorization:'Bearer operator-test-secret'}},auth,env,d);assert.equal(auth.code,200);
 const repeat=response();await handle({method:'POST',headers:{authorization:'Bearer operator-test-secret'}},repeat,env,d);assert.equal(repeat.code,429);
 guard._reset();
});

test('default probe verifies the deployed primary pair only; optional providers are not marked verified',async()=>{
 const e={...env,testerrequesty:'fake-requesty',TESTER_REQUESTY_MODEL:'test-model',TESTER_REQUESTY_PAID_MODEL:'test-model',TESTER_REQUESTY_USD_PER_MTOK_IN:'1',TESTER_REQUESTY_USD_PER_MTOK_OUT:'1',testeropenrouter:'fake-router',TESTER_OPENROUTER_MODEL:'test-model',TESTER_OPENROUTER_PAID_MODEL:'test-model',TESTER_OPENROUTER_USD_PER_MTOK_IN:'1',TESTER_OPENROUTER_USD_PER_MTOK_OUT:'1'};
 const calls=[];
 const r=await probe(e,{draftStore:{},complete:async(q,d)=>{calls.push(d.env.ACADEMY_LLM_PROVIDER);return {text:'OK'}}});
 assert.equal(r.passed,true);assert.equal(r.allProvidersVerified,false);
 assert.deepEqual(calls,['Google Gemini','Requesty','Requesty']);assert.deepEqual(r.notTested,['NVIDIA','OpenRouter']);
 const all=await probe({...e,ATHOS_PROBE_ALL:'yes'},{draftStore:{},complete:async(q,d)=>d.env.ACADEMY_LLM_PROVIDER==='NVIDIA'?{status:200,stop:'length'}:{text:'OK'}});
 assert.equal(all.passed,true);assert.equal(all.allProvidersVerified,false);assert.equal(all.providers.find(p=>p.provider==='NVIDIA').ok,false);
});
