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
