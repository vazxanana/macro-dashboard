import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {completeRouted,mayFallback,fitRequest}=createRequire(import.meta.url)('../api/_tester-routing.js');
const routes=[{ACADEMY_LLM_PROVIDER:'first'},{ACADEMY_LLM_PROVIDER:'second'},{ACADEMY_LLM_PROVIDER:'third'}];
test('explicit rate-limit status triggers one fallback with same ledger and limits',async()=>{
 const store={},seen=[];
 const result=await completeRouted(routes,{prompt:'fixture'},{store,complete:async(q,d)=>{assert.equal(d.store,store);assert.equal(d.env.ACADEMY_LLM_DAILY_USD,'0.10');seen.push(d.env.ACADEMY_LLM_PROVIDER);return seen.length===1?{status:429,error:'the language-model call failed'}:{text:'ok'};}},{ACADEMY_LLM_DAILY_USD:'0.10'});
 assert.deepEqual(seen,['first','second']);assert.equal(result.text,'ok');
});
test('reservation denial can try all configured routes within the bounded attempt limit',async()=>{
 let n=0;
 const out=await completeRouted(routes,{}, {store:{},complete:async()=>{n++;return {skipped:'budget'};}},{});
 assert.equal(n,3);assert.equal(out.skipped,'budget');
});
test('ambiguous billing, malformed output, refusal and authentication never trigger retries',()=>{
 for(const x of [{error:'timeout',costEstimated:true,status:503},{error:'failed',status:503,costUsd:.01},{error:'auth',status:401},{text:'malformed'},{stop:'length'},{fake:true,status:429,error:'fake'}])assert.equal(mayFallback(x),false);
});

const priced={ACADEMY_LLM_KEY:'fixture',ACADEMY_LLM_URL:'https://fixture.invalid/chat',ACADEMY_LLM_MODEL:'fixture',ACADEMY_LLM_DAILY_USD:'0.10',ACADEMY_LLM_MONTHLY_USD:'1',ACADEMY_LLM_USD_PER_MTOK_IN:'10',ACADEMY_LLM_USD_PER_MTOK_OUT:'50'};
test('4000 requested tokens fit conservative pricing and the configured absolute ceiling',()=>{
 const q={system:'system',prompt:'x'.repeat(4000),maxTokens:4000,cap:'feature'};
 const a=fitRequest(q,priced);assert.ok(a.maxTokens>=256&&a.maxTokens<2000);assert.equal(q.maxTokens,4000);
 const zero=fitRequest(q,{...priced,ACADEMY_LLM_USD_PER_MTOK_IN:'0',ACADEMY_LLM_USD_PER_MTOK_OUT:'0'});
 assert.equal(zero.maxTokens,4000);
});
test('an unaffordable input skips the paid provider without issuing a request',async()=>{
 const seen=[],q={prompt:'x'.repeat(4000),maxTokens:4000};
 const out=await completeRouted([{...priced,ACADEMY_LLM_PROVIDER:'expensive',ACADEMY_LLM_DAILY_USD:'0.001'},{...priced,ACADEMY_LLM_PROVIDER:'free',ACADEMY_LLM_USD_PER_MTOK_IN:'0',ACADEMY_LLM_USD_PER_MTOK_OUT:'0'}],q,{store:{},complete:async(r,d)=>{seen.push(d.env.ACADEMY_LLM_PROVIDER);assert.equal(r.maxTokens,4000);return {text:'ok'};}},{});
 assert.deepEqual(seen,['free']);assert.equal(out.routedProvider,'free');
});

test('third provider succeeds after two explicit unbilled rejections; ambiguous failure stops immediately',async()=>{
 const seen=[];
 const out=await completeRouted(routes,{}, {store:{},complete:async(q,d)=>{
  seen.push(d.env.ACADEMY_LLM_PROVIDER);return seen.length<3?{status:429,error:'rate limit'}:{text:'ok'};
 }},{});
 assert.deepEqual(seen,['first','second','third']);assert.equal(out.routedProvider,'third');
 let count=0;
 await completeRouted(routes,{}, {store:{},complete:async()=>{count++;return {status:503,error:'ambiguous',costEstimated:true};}},{});
 assert.equal(count,1);
});
