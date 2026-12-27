import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {zoneMapPlan}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const sample=()=>Array.from({length:10},(_,i)=>({time:i+1,open:10,close:10,high:11,low:9,
  ...({2:{open:12,close:11,high:15,low:10},4:{close:9},6:{open:8,close:9,high:10,low:5},8:{close:11}})[i]}));
test('Zone map combines verified bands, matching retracements and optional swing levels',()=>{
  const bars=Object.freeze(sample().map(Object.freeze)),plan=zoneMapPlan(bars,10,true);
  assert.deepEqual(plan.zones,{supply:{from:3,to:10,high:15,low:12},demand:{from:7,to:10,low:5,high:8}});
  assert.deepEqual(plan.sr,{from:1,to:10,high:15,low:5});
  assert.deepEqual(plan.fib.matches.map(m=>[m.side,m.percent]),[['supply',78.6],['demand',23.6]]);
  assert.deepEqual(zoneMapPlan(bars,10,false),{...plan,sr:null});
});
test('Unmatched retracements and unavailable swing levels leave a usable single zone',()=>{
  const bars=sample();
  bars[2].open=14.9;
  bars[6]={...bars[1],time:7};
  const plan=zoneMapPlan(bars,10,true);
  assert.deepEqual(plan,{zones:{supply:{from:3,to:10,high:15,low:14.9},demand:null},fib:null,sr:null});
});
test('No map for invalid inputs, insufficient history or a window without confirmed zones',()=>{
  for(const [count,sr] of [[9,true],[301,true],[10.5,true],[10,1],[10,undefined],[11,true]])assert.equal(zoneMapPlan(sample(),count,sr),null);
  assert.equal(zoneMapPlan(null,10,true),null);
  assert.equal(zoneMapPlan(sample().map(({time})=>({time,open:10,high:11,low:9,close:10})),10,true),null);
});
