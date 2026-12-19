import test from 'node:test';
import assert from 'node:assert/strict';
import {report,slots,verify} from './observe.mjs';
const a={market:'gold',id:'a',t:100,end:500,net:1.75,cost:.25,trade:{entry:10}};
const b={...a,id:'b',market:'nasdaq',net:-1.25};
test('gold wins simultaneous fills and capacity is released only at exit close',()=>{
  const c={...b,t:500,end:800};
  assert.deepEqual(slots([b,a,c]),[a,c]);
  assert.deepEqual(slots([{...a,end:Infinity,net:null},c]).map(x=>x.id),['a']);
});
test('reconciliation rejects price drift, missing and duplicate records',()=>{
  const r={id:'v2-a',entry:10};
  assert.equal(verify([a],[r]),1);
  assert.throws(()=>verify([a],[{...r,entry:9}]));
  assert.throws(()=>verify([a],[]));
  assert.throws(()=>verify([a,{...b,t:600}],[r,r]));
});
test('open risk is excluded from P&L, and costs are charged once more under stress',()=>{
  const x=report([[a,b],[b],[{...a,end:Infinity,net:null}]]);
  assert.equal(x.open,1);
  assert.equal(x.ordinary.net,.5);
  assert.equal(x.double.net,0);
  assert.equal(x.withoutBestTwo,-1.25);
  assert.equal(x.monthly['1970-01'].net,.5);
});
