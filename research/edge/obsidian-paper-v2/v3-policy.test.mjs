import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runV3,v3Reason,forwardV3} from './v3-policy.mjs';
const t=1800000000;
const row=(id,market='gold',over={})=>({id,market,rule:market==='gold'?'g1':'l9',t,direction:1,net:null,end:Infinity,
  record:{status:'open',kind:market==='gold'?'obsidian-g1':'obsidian-l9',t,market:market==='gold'?'xau':'nas100',side:1,first:t,entry:100,stop:98,target:104},...over});
const ready=()=>({readyThrough:t,ema:false,big:false,band:false,48:[{prior:1.5,z:1}],5:{end:t,rv:1,adx:25,dir:1,rising:true}});
const ctx=(over={})=>({source:'oanda-mid-m5-forward',releaseRevision:'7b86f4d67e56',now:t+5,start:t-3600,readThrough:{xau:t,nas100:t},seen:new Set(),brokerFlat:true,...over});
test('V3 matches the pinned thresholds and advances to another market only after a veto',()=>{
  const a=row('g'),b=row('n','nasdaq'),g=ready(),n=ready();
  const fields=new Map([[a,g],[b,n]]);
  assert.deepEqual(runV3([[b,a]],fields),[[a]]);
  g[48][0]={prior:2,z:1.999}; assert.deepEqual(runV3([[b,a]],fields),[[b]]);
  n[5].rv=0.5; assert.deepEqual(runV3([[a,b]],fields),[[b]]);
  n[5].rv=0.499; assert.deepEqual(runV3([[a,b]],fields),[[]]);
  n[5]={rv:1,adx:25,dir:-1,rising:true}; assert.equal(v3Reason(b,{},n),'adx-direction');
  n[5].adx=24.999; assert.equal(v3Reason(b,{},n),null);
  assert.equal(v3Reason(b,{gap:0,same:true,repeat:false},ready()),'immediate-reversal');
});
test('an as-of snapshot creates one shadow ticket; replay, duplicate and bad levels produce none',()=>{
  const a=row('g'),b=row('n','nasdaq'),fields=new Map([[a,ready()],[b,ready()]]);
  const r=forwardV3([b,a],fields,ctx());
  assert.deepEqual(r.intents.map(x=>[x.kind,x.symbol,x.side,x.stop,x.expiresAt]),[['shadow-only','XAUUSD','buy',98,t+300]]);
  assert.equal(forwardV3([a,b],fields,ctx({seen:new Set([r.intents[0].id])})).state,'already-seen');
  assert.equal(forwardV3([a,b],fields,ctx({source:'historical-export'})).state,'not-ready');
  assert.equal(forwardV3([a,b],fields,ctx({start:t})).state,'no-signal');
  assert.equal(forwardV3([a,b],fields,ctx({brokerFlat:false})).state,'not-ready');
  a.record.stop=101; assert.equal(forwardV3([a,b],fields,ctx()).state,'invalid-ticket');
});
test('partial feed, stale studies, lookahead exits and expired opportunities fail closed',()=>{
  const a=row('g'),b=row('n','nasdaq'),f=new Map([[a,ready()],[b,ready()]]);
  assert.equal(forwardV3([a,b],f,ctx({readThrough:{xau:t,nas100:t-300}})).state,'not-ready');
  f.get(a)[5].end=t-300; assert.equal(forwardV3([a,b],f,ctx()).state,'feature-gap');
  f.set(a,ready()); a.end=t+300; assert.equal(forwardV3([a,b],f,ctx()).state,'invalid-opportunities');
  a.end=Infinity; assert.equal(forwardV3([a,b],f,ctx({now:t+300,readThrough:{xau:t+300,nas100:t+300}})).state,'no-signal');
  a.record.first=t+10; assert.equal(forwardV3([a,b],f,ctx()).state,'invalid-ticket');
});

test('retrospective limit-fill rows never produce market-intent tickets',()=>{
  for(const [market,rule] of [['gold','g3'],['nasdaq','m1']]){
    const x=row('limit',market,{rule}); x.record.kind='obsidian-'+rule;
    assert.deepEqual(forwardV3([x],new Map([[x,ready()]]),ctx()),{state:'requires-resting-limit',intents:[]});
  }
});

test('direct evaluation never emits an old-policy ticket for the combined V3 release',()=>{
  const a=row('g'), facts=new Map([[a,ready()]]);
  assert.deepEqual(forwardV3([a],facts,ctx({releaseRevision:'043c34464cc5'})),{state:'release-mismatch',intents:[]});
  const result=forwardV3([a],facts,ctx());
  assert.equal(result.intents[0].releaseRevision,'7b86f4d67e56');
});
