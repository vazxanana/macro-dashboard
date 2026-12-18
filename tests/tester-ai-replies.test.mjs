import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {code,parseCodeReply}=require('../api/_tester-code.js');
const {draft}=require('../api/_tester-draft.js');
const {WHY,CEILING}=require('../api/_tester-reply.js');
const env={TESTER_AI:'on',TESTER_AI_PROVIDER:'gemini',TESTER_GEMINI_API_KEY:'fixture',TESTER_GEMINI_MODEL:'fixture',TESTER_GEMINI_PAID_MODEL:'fixture',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1',TESTER_AI_DAILY_USD:'0.1',TESTER_AI_MONTHLY_USD:'1',TESTER_AI_MAX_CALLS_DAY:'10'};
const source='def signals(bars):\n    return [0]*len(bars)';
const input={operation:'debug',language:'python',kind:'strategy',prompt:'Look at the hold period',source,shareSource:true};
const spec={rule:'cross',p:{fast:9,slow:21},side:'both',stopK:1.5,targetR:3,riskPct:0.25,maxBars:50};
const fence='\u0060\u0060\u0060';
const wrap=x=>'Here is one answer:\n'+fence+'json\n'+JSON.stringify(x)+'\n'+fence+'\nReview before using.';
async function request(mode,response,body=input,e=env){
 const res={status(n){this.n=n;return this;},json(v){this.v=v;return this;}};
 let calls=0;
 const deps={draftStore:{},complete:async()=>{calls++;return typeof response==='string'?{text:response,available:true}:response;}};
 if(mode==='code')await code(body,e,res,deps);
 else await draft('Make a crossover draft',e,res,deps);
 return {...res,calls};
}
test('wrapper recovery accepts one object; braces and escaped quotes inside code are data',async()=>{
 const candidate=source+'\n# {"mark": "\\"hello\\""}';
 const r=await request('code',wrap({code:candidate,explanation:'Reviewed'}));
 assert.equal(r.n,200);assert.equal(r.v.code,candidate);assert.equal(r.v.requiresReview,true);assert.equal(r.calls,1);
 const d=await request('draft',wrap(spec));
 assert.equal(d.n,200);assert.deepEqual(d.v.draft,spec);assert.equal(d.calls,1);
});
test('wrapper recovery rejects ambiguous, malformed, duplicate, nested-array and oversized replies',()=>{
 for(const [text,reason] of [
  ['  ','empty'],['Not JSON.','unreadable'],['[{"a":1}]','unreadable'],
  ['Info {"a":1,}','unreadable'],['Info {"a":1,"a":2}','unreadable'],
  ['Info {"a":1} {"b":2}','multiple'],['Info {"a":1} {"b":','multiple'],
  ['Info {"a":1} }','unreadable'],['x'.repeat(32769),'tooLong']
 ]){
  assert.deepEqual(parseCodeReply(text),{ok:false,reason},text.slice(0,40));
 }
});
test('code field removes only full fence; review preserves the requested source exactly',async()=>{
 const quoted='def signals(bars):\r\n    # Curly quotes remain data: “example”\r\n    return [0]*len(bars)';
 const framed=fence+'python\r\n'+quoted+'\r\n'+fence;
 const output=wrap({code:framed,explanation:'Review required'});
 assert.equal((await request('code',output)).v.code,quoted);
 const review=await request('code',output,{...input,operation:'review',source:framed});
 assert.equal(review.n,200);assert.equal(review.v.code,framed);
 assert.equal((await request('code',output,{...input,operation:'review',source:quoted})).n,422);
});
test('errors are actionable, fixed text, and never retry a malformed completion',async()=>{
 const secretLookingOutput='Private fake fixture detail';
 for(const [reply,expected] of [
  ['No JSON: '+secretLookingOutput,WHY.unreadable],['',WHY.empty],
  [wrap({code:source}),/exactly/],[wrap({code:[source],explanation:'ok'}),/no code/],
  [wrap({code:source,explanation:2}),/no text explanation/],
  [wrap({code:fence+'\n'+fence,explanation:'ok'}),/no code/],
  [wrap({code:'x'.repeat(20001),explanation:'ok'}),/20,000/],
  [wrap({code:source,explanation:'x'.repeat(4001)}),/4,000/],
 ]){
  const r=await request('code',reply);
  assert.equal(r.n,422);assert.equal(r.calls,1);
  assert.ok(!r.v.error.includes(secretLookingOutput));
  if(typeof expected==='string')assert.equal(r.v.error,expected);
  else assert.match(r.v.error,expected);
 }
 const draftInvalid=await request('draft',wrap({...spec,p:{fast:22,slow:10}}));
 assert.equal(draftInvalid.n,422);assert.match(draftInvalid.v.error,/unchanged/);
 const truncated=await request('code',{text:wrap({code:source,explanation:'ok'}),stop:'length'});
 assert.equal(truncated.n,503);assert.match(truncated.v.error,/truncated/);
});
test('preflight pricing rejection remains unbilled and distinct from used allowance',async()=>{
 const tight={...env,TESTER_AI_DAILY_USD:'0.0001'};
 for(const mode of ['code','draft']){
  const r=await request(mode,'must not be called',input,tight);
  assert.equal(r.n,429);assert.equal(r.calls,0);assert.equal(r.v.error,CEILING);
  const spent=await request(mode,{skipped:'budget'});
  assert.equal(spent.n,429);assert.equal(spent.calls,1);assert.notEqual(spent.v.error,CEILING);
 }
});
