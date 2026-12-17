import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {auditSignals}=require('../research/edge/prefix-audit.cjs');
const S=require('../assets/cp-strategy.js');
const bars=Array.from({length:300},(_,i)=>{const c=100+Math.sin(i/9)*3;return {time:i*60,open:c,high:c+.5,low:c-.5,close:c};});
test('prefix audit passes causal native signals',async()=>{
 for(const [name,rule] of Object.entries(S.RULES)){
  if(name==='signals')continue; // supplied by an external runner, not a native signal rule
  const r=await auditSignals(b=>rule.sig(b,S.defaults(name)),bars);
  assert.equal(r.passed,true,name);
 }
});
test('prefix audit detects future-dependent signals',async()=>{
 const r=await auditSignals(b=>b.map((v,i)=>b[i+1]&&b[i+1].close>v.close?1:0),bars);
 assert.equal(r.passed,false);assert.ok(r.mismatches>0);
});
test('prefix audit detects non-reproducible outputs',async()=>{
 let count=0;
 const r=await auditSignals(b=>b.map(()=>++count%2),bars.slice(0,299));
 assert.equal(r.passed,false);
});
test('prefix audit rejects malformed outputs',async()=>{
 await assert.rejects(auditSignals(b=>[1],bars),/one finite value/);
});

test('indicator warm-up nulls are compared rather than coerced to zero',async()=>{
 const b=Array.from({length:80},(_,i)=>({time:i,close:i}));
 const r=await auditSignals(x=>x.map((v,i)=>i<5?null:v.close),b,{allowNull:true});
 assert.equal(r.passed,true);
 const bias=await auditSignals(x=>x.map((v,i)=>i===x.length-1?null:v.close),b,{allowNull:true});
 assert.equal(bias.passed,false);
 await assert.rejects(()=>auditSignals(x=>x.map(()=>null),b),/finite/);
});
test('prefix audits respect cancellation and snapshot reused outputs',async()=>{
 const b=Array.from({length:80},(_,i)=>({time:i,close:i})),c=new AbortController();
 let calls=0;
 await assert.rejects(()=>auditSignals(x=>{calls++;c.abort();return x.map(()=>0);},b,{signal:c.signal}),/cancelled/);
 assert.equal(calls,1);
 const shared=[];
 const r=await auditSignals(x=>{shared.length=x.length;shared.fill(x.length);return shared;},b);
 assert.equal(r.passed,false);
});
