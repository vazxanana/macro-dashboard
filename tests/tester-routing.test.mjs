import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {completeRouted,mayFallback}=createRequire(import.meta.url)('../api/_tester-routing.js');
const routes=[{ACADEMY_LLM_PROVIDER:'first'},{ACADEMY_LLM_PROVIDER:'second'},{ACADEMY_LLM_PROVIDER:'third'}];
test('explicit rate-limit status triggers one fallback with same ledger and limits',async()=>{
 const store={},seen=[];
 const result=await completeRouted(routes,{prompt:'fixture'},{store,complete:async(q,d)=>{assert.equal(d.store,store);assert.equal(d.env.ACADEMY_LLM_DAILY_USD,'0.10');seen.push(d.env.ACADEMY_LLM_PROVIDER);return seen.length===1?{status:429,error:'the language-model call failed'}:{text:'ok'};}},{ACADEMY_LLM_DAILY_USD:'0.10'});
 assert.deepEqual(seen,['first','second']);assert.equal(result.text,'ok');
});
test('reservation denial can select a cheaper configured route, but only two attempts',async()=>{
 let n=0;
 const out=await completeRouted(routes,{}, {store:{},complete:async()=>{n++;return {skipped:'budget'};}},{});
 assert.equal(n,2);assert.equal(out.skipped,'budget');
});
test('ambiguous billing, malformed output, refusal and authentication never trigger retries',()=>{
 for(const x of [{error:'timeout',costEstimated:true,status:503},{error:'failed',status:503,costUsd:.01},{error:'auth',status:401},{text:'malformed'},{stop:'length'},{fake:true,status:429,error:'fake'}])assert.equal(mayFallback(x),false);
});
