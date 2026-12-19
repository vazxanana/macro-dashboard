'use strict';
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const test=require('node:test');
const {buildDraftPrompt,decodeDraft}=require('../api/_tester-code-draft.js');
const {code}=require('../api/_tester-code.js');
const {complete}=require('../api/_academy-llm.js');

const input={operation:'generate',language:'pine',kind:'indicator',prompt:'  Plot close in Pine v6.  ',source:'Ignored by wire but influences historical retrieval.'};
const python='def signals(bars):\n    return [0]*len(bars)';
const review={operation:'review',language:'python',kind:'strategy',prompt:' Check only. ',source:python,shareSource:true};
const pine='//@version=6\nindicator("Close")\nplot(close)';
const fenced='```pine\n'+pine+'\n```';
const fixtureEnv={TESTER_GEMINI_API_KEY:'not-a-key',TESTER_GEMINI_MODEL:'fixture',TESTER_GEMINI_PAID_MODEL:'fixture',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1'};
const hash=s=>createHash('sha256').update(s).digest('hex');
async function invoke(body,env,{complete:fn,creditFence}={}){
 const res={status(n){this.n=n;return this;},json(v){this.v=v;return this;}}, map=new Map();
 const draftStore={async get(k,f){return map.get(k)??f;},async update(k,f,fn){const v=fn(map.get(k)??f);map.set(k,v);return v;}};
 await code(body,env,res,{draftStore,creditFence,complete:fn});
 return res;
}

test('repeatable canonical prompts match pre-refactor provider messages byte-for-byte',async()=>{
 for(const [body,systemHash,wire,candidate] of [
  [input,'094e75dcd267371e762a172d45816d54718ff3255f5c951b2d01f986f8c8debe','{"operation":"generate","language":"pine","kind":"indicator","prompt":"Plot close in Pine v6."}',fenced],
  [review,'a5ff76b8c48d1c64abc35160fa76a7b614435ed45650ee8dc024d67b6ed3d86c',JSON.stringify({operation:'review',language:'python',kind:'strategy',prompt:'Check only.',source:python}),python],
 ]){
  const built=buildDraftPrompt(body);
  assert.deepEqual(buildDraftPrompt({...body}),built);
  assert.equal(hash(built.groundedSystem),systemHash);
  assert.equal(built.input,wire);
  let calls=0;
  const res=await invoke(body,fixtureEnv,{complete:async q=>{
   calls++;
   assert.equal(q.system,built.groundedSystem);
   assert.equal(q.prompt,wire);
   assert.equal(q.acceptReply(JSON.stringify({code:candidate,explanation:'ok'})),true);
   return {text:JSON.stringify({code:candidate,explanation:'ok'})};
  }});
  assert.equal(calls,1);
  assert.equal(res.n,200);
  assert.equal(res.v.code,body.operation==='generate'?pine:python);
 }
});

test('canonical decoder preserves strict fields, fence handling and review identity',()=>{
 assert.deepEqual(decodeDraft(JSON.stringify({code:fenced,explanation:'ok'}),'generate',undefined),{ok:true,candidate:pine,explanation:'ok'});
 assert.deepEqual(decodeDraft(JSON.stringify({code:python,explanation:'ok'}),'review',python),{ok:true,candidate:python,explanation:'ok'});
 for(const [reply,operation,source,error] of [
  [{code:pine,explanation:'ok',extra:true},'generate',undefined,'The AI reply must contain exactly a code field and an explanation field. No code was applied.'],
  [{code:' ',explanation:'ok'},'generate',undefined,'The AI reply had no code. Try a more specific request.'],
  [{code:python+'\n',explanation:'ok'},'review',python,'Reviewer attempted to change the source. No changes applied.'],
 ]){
  assert.deepEqual(decodeDraft(JSON.stringify(reply),operation,source),{ok:false,error});
 }
});

test('free, unattested, and missing or denied shared credit cannot reach transport',async()=>{
 let transport=0;
 const fn=(q,d)=>complete(q,{...d,fetch:async()=>{transport++;throw Error('Unexpected network');}});
 const fence={...fixtureEnv,TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'gemini'};
 for(const [body,env,creditFence,status,error] of [
  [{...input,freeOnly:true},fixtureEnv,undefined,400,'Astraea code assistance uses configured paid models only. No provider request was sent.'],
  [input,{},undefined,503,'No approved paid Astraea code model is configured. No provider request was sent.'],
  [input,fence,undefined,503,'The shared AI credit guard is unavailable. No provider request was sent.'],
  [input,fence,{async reserve(){return {state:'limit'};}},429,'AI allowance reached.'],
 ]){
  const res=await invoke(body,env,{complete:fn,creditFence});
  assert.equal(res.n,status);
  assert.equal(res.v.error,error);
 }
 assert.equal(transport,0);
});
