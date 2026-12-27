import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {shortestZoneMap}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const sample=()=>Array.from({length:10},(_,i)=>({time:i+5,open:10,close:10,high:11,low:9,
  ...({2:{open:12,close:11,high:15,low:10},4:{close:9},6:{open:8,close:9,high:10,low:5},8:{close:11}})[i]}));
test('Shortest complete map accepts a ten-bar window even when the upper limit exceeds available data',()=>{
  const bars=Object.freeze(sample().map(Object.freeze));
  const {count,plan}=shortestZoneMap(bars,300);
  assert.equal(count,10);
  assert.ok(plan.sr&&plan.zones.supply&&plan.zones.demand);
  assert.deepEqual(plan.fib.matches.map(m=>m.side),['supply','demand']);
  assert.deepEqual(shortestZoneMap(bars,10),{count,plan});
});
test('The scan grows only as far as the earliest valid pair of confirmed swings',()=>{
  const data=sample();
  const bars=[{...data[0],time:3},{...data[0],time:4},...data,{...data[0],time:15}];
  assert.equal(shortestZoneMap(bars,10),null);
  assert.equal(shortestZoneMap(bars,13).count,11);
});
test('A match on just one side, missing history and invalid limits cannot qualify',()=>{
  const bars=sample();
  bars[2].open=14.9;
  assert.equal(shortestZoneMap(bars,10),null);
  for(const limit of [9,301,'10',10.5])assert.equal(shortestZoneMap(sample(),limit),null);
  assert.equal(shortestZoneMap(null,10),null);
  assert.equal(shortestZoneMap(sample().slice(1),10),null);
});
