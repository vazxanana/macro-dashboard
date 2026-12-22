import test from 'node:test';
import assert from 'node:assert/strict';
import {observeOpening,patientFeed,OPENING_LAST_READ} from '../council/obsidian-v3-opening.mjs';
import {DEMO_CONFIRMATION_RESERVE_MS,V3_DEMO_TIMING} from '../council/obsidian-v3-timing.mjs';
import {REVISION} from '../council/obsidian-v3-demo-guard.mjs';
const EDGE=1796870100000;
const time=(start=EDGE)=>{let now=start;return {clock:()=>now,sleep:async ms=>{now+=ms;}};};
const missing={state:'blocked',reason:'opening-not-observed'};
test('waits for a late first tick and stops as soon as it is there',async()=>{
  const t=time(), at=[];
  const feed={prime:async()=>({state:'primed'}),observe:async()=>{at.push(t.clock()-EDGE);return at.at(-1)>=2200?{state:'observed'}:missing;}};
  assert.equal((await patientFeed(feed,t).observe()).state,'observed');
  assert.deepEqual(at,[0,200,400,600,800,1000,1200,1400,1600,1800,2000,2200]);
});
test('a refused or changed feed is final: never asked again',async()=>{
  const t=time();let n=0;
  const r=await observeOpening({feed:{observe:async()=>{n++;return {state:'blocked',reason:'candle-feed-unverified'};}},...t});
  assert.equal(n,1);assert.deepEqual(r,{result:{state:'blocked',reason:'candle-feed-unverified'},retried:false});
});
test('looking always ends with the broker reserve untouched',async()=>{
  const t=time();const r=await observeOpening({feed:{observe:async()=>missing},...t});
  assert.equal(r.result.reason,'opening-not-observed');
  assert.ok(t.clock()-EDGE<=OPENING_LAST_READ&&V3_DEMO_TIMING.openingMs-(t.clock()-EDGE)>DEMO_CONFIRMATION_RESERVE_MS);
});
test('the closed candles are offered during the wait, again only when they changed, and a failure there changes nothing',async()=>{
  const t=time();let n=0,offered=[];
  const feed={pending:()=>({edge:EDGE/1000,closed:{xau:[{close:n<3?1:2}]}}),observe:async()=>++n>4?{state:'observed'}:missing};
  const r=await observeOpening({feed,...t,onPending:p=>{offered.push(p.edge);throw Error('model busy');}});
  assert.equal(r.result.state,'observed');assert.deepEqual(offered,[EDGE/1000,EDGE/1000]);
});
test('one failed read in the middle of the wait is asked again, a second one ends the look',async()=>{
  const down={state:'blocked',reason:'candle-feed-temporarily-unavailable'};
  for(const [answers,state] of [[[missing,down,missing,{state:'observed'}],'observed'],[[missing,down,down,{state:'observed'}],'blocked']]){
    const t=time(), left=[...answers];
    assert.equal((await observeOpening({feed:{observe:async()=>left.shift()},...t})).result.state,state);
  }
});
