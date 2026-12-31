import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const query of ['compare supply and demand retests','count retests']){
 test(query+' works directly and creates no approvable drawing',async()=>{
  const p=historyPage();
  const result=await p.ask(query);
  assert.equal(result.ok,true,result.text);
  if(query.startsWith('compare')){
   assert.match(result.text,/supply/i);
   assert.match(result.text,/demand/i);
  }else assert.match(result.text,/retests/i);
  assert.equal(result.go,null);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 });
 for(const [label,change] of [
  ['replay',p=>p.cx.replay=()=>true],
  ['unready chart',p=>p.state.ready=false],
  ['malformed earlier candle',p=>p.bars[81].low=25],
  ['invalid recent candle',p=>p.bars[196].close=NaN],
  ['non-monotonic time',p=>p.bars[82].time=p.bars[81].time]
 ])test(query+' rejects '+label,async()=>{
  const p=historyPage();
  change(p);
  assert.equal((await p.ask(query)).ok,false);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 });
 for(const [label,change] of [
  ['deadline',p=>p.setNow(31000)],
  ['earlier bar correction',p=>p.bars[81].high++],
  ['panel switch',p=>p.state.activeChart++],
  ['replay',p=>p.cx.replay=()=>true]
 ])test(query+' blocks stale follow-up after '+label,async()=>{
  const p=historyPage();
  assert.equal((await p.ask(query)).ok,true);
  change(p);
  const result=await p.ask('older retest');
  assert.equal(result.ok,false);
  assert.match(result.text,/expired|changed/i);
  assert.equal(p.layers.length,0);
 });
 test(query+' invalidates an earlier setup drawing approval',async()=>{
  const p=historyPage();
  assert.equal((await p.ask('show a trade opportunity')).ok,true);
  assert.match((await p.ask('mark it')).text,/approve drawing/i);
  assert.equal((await p.ask(query)).ok,true);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 });
}
