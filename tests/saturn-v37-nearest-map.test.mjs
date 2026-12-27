import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {nearestZoneMap}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const sample=()=>Array.from({length:10},(_,i)=>({time:i+5,open:10,close:10,high:11,low:9,
  ...({2:{open:12,close:11,high:15,low:10},4:{close:9},6:{open:8,close:9,high:10,low:5},8:{close:11}})[i]}));
test('A complete map beats a shorter partial map and wins the earliest tie',()=>{
  const data=sample();
  const bars=[{...data[0],time:4},...data,{...data[0],time:15}];
  const partial=nearestZoneMap(bars,10);
  assert.equal(partial.count,10);
  assert.deepEqual(partial.missing,['supply zone','Fibonacci level in supply','support and resistance pair']);
  const best=nearestZoneMap(bars,300);
  assert.equal(best.count,11);
  assert.deepEqual(best.missing,[]);
  assert.ok(best.plan.zones.supply&&best.plan.zones.demand&&best.plan.sr);
});
test('Partial maps prefer fewer missing features then a shorter window',()=>{
  const data=sample();
  data[2].open=14.9;
  const bars=[{...data[0],time:4},...data,{...data[0],time:15}];
  const result=nearestZoneMap(bars,12);
  assert.equal(result.count,11);
  assert.deepEqual(result.missing,['Fibonacci level in supply']);
});
test('A valid zone is mandatory and the search limit must be an integer in range',()=>{
  assert.equal(nearestZoneMap(sample().map(({time})=>({time,open:10,high:11,low:9,close:10})),10),null);
  assert.equal(nearestZoneMap(null,10),null);
  assert.equal(nearestZoneMap(sample().slice(1),10),null);
  for(const limit of [9,301,'10',10.5])assert.equal(nearestZoneMap(sample(),limit),null);
});
