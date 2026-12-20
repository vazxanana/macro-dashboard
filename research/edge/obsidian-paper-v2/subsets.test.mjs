import test from 'node:test';
import assert from 'node:assert/strict';
import {pack,contributions} from './subsets.mjs';
import {grid} from './thresholds.mjs';

test('nine rule encoding excludes the sixth optional veto',()=>{
  const f={bits:7,hits:new Set(['16/70'])};
  assert.equal(pack(63,f),511);
  assert.equal(pack(59,f),511);
  assert.equal(pack(4,{bits:0,hits:new Set()}),0);
  assert.equal(pack(59,{...f,bits:1}),319);
});
test('marginal contributions split interactions and recover net difference',()=>{
  assert.deepEqual(contributions([10,12,14,20]),[4,6]);
  assert.throws(()=>contributions([1,2,3]));
});
test('threshold grid is unique and anchored to the reference',()=>{
  const g=grid();
  assert.equal(new Set(g.map(x=>JSON.stringify(x))).size,243);
  assert.deepEqual(g[121],{tail:.25,mid:.75,far:1.5,rsi:0,wrong:0});
});
