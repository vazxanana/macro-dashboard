import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare,replay,compare,START} from './run.mjs';

function row(i,opts={}) {
  const t=START+i*86400+9*3600;
  return {id:String(i),kind:'obsidian-l8',market:'nas100',side:1,t,first:t+5,entry:20000,stop:19970,
    src:'live',status:'stopped',R:-1,endT:t+300,...opts};
}
test('hours, source and observation latency are checked at entry',()=>{
  const x=row(0);
  assert.equal(prepare([{...x,first:x.t+900}],START).length,1);
  for(const r of [{...x,first:x.t+901},{...x,src:'replay'},row(0,{t:START+72000,first:START+72000,endT:START+72200}),
    row(0,{kind:'obsidian-f1',t:START+21600,first:START+21600,endT:START+21900})])
    assert.equal(prepare([r],START).length,0);
});
test('open positions occupy their side, costs charged only on close',()=>{
  const x=row(0,{status:'open',R:null,endT:null});
  const y=row(1,{side:-1,stop:20030});
  const result=compare(prepare([row(2),y,x],START));
  assert.equal(result.control.open,1);
  assert.equal(result.control.closed,1);
  assert.equal(result.control.double,-1.072);
});
test('skipping a trade releases capacity for another rule',()=>{
  const x=row(0),y=row(1,{kind:'obsidian-l9',R:2});
  const rows=prepare([y,{...x,endT:y.t+60}],START);
  assert.equal(replay(rows,'control')[0].id,'0');
  assert.equal(compare(rows).skip09.delta,3);
  assert.equal(compare(rows).skip09.closed,1);
});
test('a narrow stop exceeds the friction budget, duplicate entries are rejected',()=>{
  const x=row(0,{stop:19990});
  assert.equal(compare(prepare([x],START)).costCap.closed,0);
  assert.throws(()=>prepare([x,x],START),/duplicate/);
});
test('300-entry cutoff ignores later outcomes and waits for open trades',()=>{
  const rows=Array.from({length:301},(_,i)=>row(i));
  const result=compare(prepare(rows,START),true);
  assert.equal(result.control.closed,300);
  assert.equal(result.skip09.status,'failed screen');
  assert.equal(result.costCap.status,'inconclusive');
  assert.equal(result.skip09.bound,310.8);
  rows[299]=row(299,{status:'open',R:null,endT:null});
  assert.equal(compare(prepare(rows,START),true).skip09.status,'pending');
});
