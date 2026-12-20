import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoRunner} from '../council/obsidian-v3-demo-runner.mjs';
const select={key:'A'.repeat(43),kind:'demo',owned:true,accountId:'123'}, NOW=1795000200050;
const arm={armed:true,halted:false,armedAt:NOW-60000,controlEpoch:4,riskBps:25,accountId:'123'};
function fixture(overrides={}){
  const seen=[];
  const runner=makeDemoRunner({db:{},clock:()=>NOW,feed:{observe:async()=>{seen.push('feed');return {state:'observed',frames:{}}}},
    readControl:async()=>{seen.push('arm');return arm},
    loadModel:async()=>{seen.push('model');return {}},
    openDemo:async()=>{seen.push('broker');throw Error('must not open')},...overrides});
  return {runner,seen};
}
test('the coordinator never opens a connection for live, mismatched, disarmed or generation-less accounts',async()=>{
  const {runner,seen}=fixture();
  for(const invalid of [{kind:'live'},{owned:false},{accountId:'123.2'},{key:'raw'}])
    assert.equal((await runner.run({...select,...invalid})).reason,'demo-only');
  assert.deepEqual(seen,[]);
  for(const control of [{...arm,accountId:'321'},{...arm,controlEpoch:undefined},{...arm,halted:true}]){
    const {runner:r,seen:s}=fixture({readControl:async()=>control});
    assert.equal((await r.run(select)).reason,'disarmed');
    assert.deepEqual(s,[]);
  }
});
test('an unavailable feed or missing causal model blocks before a broker session',async()=>{
  const blocked=fixture({feed:{observe:async()=>({state:'blocked',reason:'feed-not-primed'})}});
  assert.equal((await blocked.runner.run(select)).reason,'feed-not-primed');
  assert.deepEqual(blocked.seen,['arm']);
  const {runner,seen}=fixture();
  assert.equal((await runner.run(select)).reason,'state-not-ready');
  assert.deepEqual(seen,['arm','feed','model']);
});
