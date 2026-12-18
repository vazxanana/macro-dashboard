import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {code}=require('../api/_tester-code.js');
const env={TESTER_GEMINI_API_KEY:'fixture',TESTER_GEMINI_MODEL:'fixture-model'};
const body={operation:'generate',language:'python',kind:'strategy',prompt:'EMA crossover'};
async function run(b=body,answer={code:'def signals(bars): return [0]*len(bars)',explanation:'Draft'},e=env){
 const r={status(n){this.n=n;return this},json(v){this.v=v;return this}};
 await code(b,e,r,{draftStore:{},complete:async()=>({text:JSON.stringify(answer)})});return r;
}
test('AI code is returned as review-only text',async()=>{const r=await run();assert.equal(r.n,200);assert.equal(r.v.requiresReview,true);});
test('source sharing requires explicit consent',async()=>{assert.equal((await run({...body,operation:'debug',source:'code'})).n,400);assert.equal((await run({...body,operation:'debug',source:'code',shareSource:true})).n,200);});
test('reject invalid output and missing provider',async()=>{assert.equal((await run(body,{code:'x',explanation:'x',extra:true})).n,422);assert.equal((await run(body,{},{})).n,503);});

test('independent verification uses another configured provider and cannot rewrite the draft',async()=>{
 const e={...env,testernvidia:'fixture-second',TESTER_NVIDIA_MODEL:'fixture-second-model'};
 const b={...body,operation:'verify',source:'def signals(bars): return [0]*len(bars)',shareSource:true,generatedBy:'Google Gemini'};
 const r=await run(b, {code:b.source,explanation:'Review findings'},e);
 assert.equal(r.n,200);assert.equal(r.v.provider,'NVIDIA');assert.equal(r.v.independent,true);assert.equal(r.v.code,b.source);
 assert.equal((await run(b,{code:'changed',explanation:'Review'},e)).n,422);
 assert.equal((await run(b,{code:b.source,explanation:'Review'},env)).n,503);
 assert.equal((await run({...b,shareSource:false},undefined,e)).n,400);
});

test('reported Pine prompt returns review-only built-in code, without credits or source',async()=>{
 const b={operation:'generate',language:'pine',kind:'strategy',prompt:'market structure mapping and trade supply and demand',source:'Private input not shared'};
 const res={status(n){this.n=n;return this},json(v){this.v=v;return this}};
 let reached=0;
 await code(b,{TESTER_AI:'off'},res,{complete:async()=>{reached++}});
 assert.equal(res.n,200);
 assert.equal(res.v.source,'local-template');
 assert.equal(res.v.provider,null);
 assert.equal(res.v.requiresReview,true);
 assert.doesNotMatch(res.v.code,/Private input/);
 assert.equal(reached,0);
 assert.equal((await run({...b,prompt:b.prompt+' on two different timeframes'},undefined,{})).n,503);
});

test('redacted error separates credit guard, quota, model, credentials and timeout',async()=>{
 for(const [answer,expected] of [
   [{guardUnavailable:true,error:'private guard details'},/No provider request was sent/],
   [{status:429,error:'private upstream quota'},/quota or billing limit/],
   [{status:401,error:'private upstream credential'},/key and model permissions/],
   [{status:404,error:'private upstream model'},/configured model or request/],
   [{status:0,errorType:'timeout',error:'private upstream message'},/timed out/],
 ]){
  const res={status(n){this.n=n;return this},json(v){this.v=v;return this}};
  await code(body,env,res,{draftStore:{},complete:async()=>answer});
  assert.equal(res.n,503);assert.match(res.v.error,expected);assert.doesNotMatch(res.v.error,/private/);
 }
});
