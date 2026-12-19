import test from 'node:test';
import assert from 'node:assert/strict';
import {regimes,target,nasFlags} from './filters.mjs';
test('trailing rank and five-close direction exclude signal day and future dates',()=>{
  const vals=new Map(),date=i=>new Date(i*86400000).toISOString().slice(0,10);
  for(let i=0;i<252;i++)vals.set(date(i),i+1);
  vals.set(date(252),189);
  vals.set(date(253),500);
  const get=regimes(vals);
  assert.deepEqual(get(253*86400+60),{high:true,q:true,up:false,down:true});
  assert.equal(get(254*86400).up,true);
  assert.equal(get(259*86400),null);
  assert.equal(get(252*86400),null);
});
test('EMA and falling volatility are independent alternatives',()=>{
  const r={high:false,q:true,up:false,down:true};
  assert.equal(nasFlags(r,false).highEMA,false);
  assert.equal(nasFlags(r,false).qEMA,true);
  assert.equal(nasFlags(r,false).highDown,true);
  assert.equal(nasFlags(r,null).highEMA,null);
  assert.equal(nasFlags(null,true).up,null);
});
test('adaptive targets respect G2 and missing data',()=>{
  assert.equal(target('g1',1.99),6);
  assert.equal(target('g3',2),2);
  assert.equal(target('g2',-2),2);
  assert.equal(target('g1',NaN),2);
});
