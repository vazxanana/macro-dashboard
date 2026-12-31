import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {zoneHealth}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const zone=Object.freeze({from:1,to:3,high:12,low:10});
const bars=(...values)=>[11,...values].map((v,i)=>{
  const [close,low=close,high=close]=Array.isArray(v)?v:[v];
  return {time:3+i,open:close,high,low,close};
});
test('Only bars after the anchor count, and distinct wick visits are separated by a full exit',()=>{
  assert.deepEqual(zoneHealth(bars(),zone,'supply'),{status:'untouched',touches:0});
  assert.deepEqual(zoneHealth(bars(9,8),zone,'supply'),{status:'untouched',touches:0});
  assert.deepEqual(zoneHealth(bars([9,8,10],[9,8,13],8,[9,9,11]),zone,'supply'),{status:'tested',touches:2});
  assert.deepEqual(zoneHealth(bars([13,12,14],14),zone,'demand'),{status:'tested',touches:1});
});
test('Either boundary counts as inside, and a close beyond the far edge permanently breaks the zone',()=>{
  for(const side of ['supply','demand']){
    for(const edge of [10,12])assert.deepEqual(zoneHealth(bars(edge),zone,side),{status:'inside',touches:1});
    const beyond=side==='supply'?13:9;
    assert.deepEqual(zoneHealth(bars(11,beyond,beyond,11),zone,side),{status:'broken',touches:1});
    assert.deepEqual(zoneHealth(bars(beyond),zone,side),{status:'broken',touches:0});
  }
});
test('Reject missing or invalid anchors and malformed candles even after a break',()=>{
  assert.equal(zoneHealth(bars(),zone,'other'),null);
  for(const patch of [{from:3},{from:0},{to:4},{high:10},{low:0},{high:Infinity},{to:'3'}]){
    assert.equal(zoneHealth(bars(),{...zone,...patch},'demand'),null);
  }
  for(const patch of [{time:4},{time:3},{time:5.5},{low:-1},{high:NaN},{open:15},{close:8}]){
    const data=bars(13,11);
    Object.assign(data[2],patch);
    assert.equal(zoneHealth(data,zone,'supply'),null);
  }
});
