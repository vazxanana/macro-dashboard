import test from 'node:test';
import assert from 'node:assert/strict';
import {proxy,nights} from './cad-slot.mjs';
const o={id:'c2',ts:900,deadEnd:6300,D:.002,midR:1.965};
const spans=[['c2|s0',1200,1500],['c2|t0',2100,2400],['c2|t1',3900,4200]];
test('proxy windows respect side, candle grid and maximum deadline',()=>{
  assert.equal(proxy(o,spans,'first'),2700);
  assert.equal(proxy(o,spans,'last'),4500);
  assert.equal(proxy({...o,midR:-1.035},spans,'last'),1800);
  assert.equal(proxy(o,spans,'deadline'),6300);
});
test('no inferred fills where no matching span exists or a time exit applies',()=>{
  assert.equal(proxy(o,[],'first'),6300);
  assert.equal(proxy({...o,timeExit:true},spans,'last'),6300);
});
test('rollover excludes entry and includes exit with triple Friday',()=>{
  const t=Date.UTC(2026,11,18,22)/1000;
  assert.equal(nights(t-1,t),3);
  assert.equal(nights(t,t+3*86400),1);
});
