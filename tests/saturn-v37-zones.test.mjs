import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {supplyDemandZones}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const time=i=>1700000000+i*60;
const sample=()=>Array.from({length:10},(_,i)=>({time:time(i),open:10,close:10,high:11,low:9,
  ...({2:{open:12,close:11,high:15,low:10},4:{close:9},6:{open:8,close:9,high:10,low:5},8:{close:11}})[i]}));
const supply={from:time(2),to:time(9),high:15,low:12};
const demand={from:time(6),to:time(9),high:8,low:5};
test('Supply and demand use wick boundaries and confirm departure on the second close',()=>{
  const bars=Object.freeze(sample().map(Object.freeze));
  assert.deepEqual(supplyDemandZones(bars,10),{supply,demand});
});
test('A close beyond the wick invalidates only its own zone, unlike a wick or equal close',()=>{
  for(const close of [4,5,15,16]){
    const bars=sample();
    Object.assign(bars[9],{high:17,low:3,close});
    assert.deepEqual(supplyDemandZones(bars,10),{supply:close>15?null:supply,demand:close<5?null:demand});
  }
});
test('Ties, absent departures and wickless swings do not define zones',()=>{
  for(const [i,patch,key] of [[0,{high:15},'supply'],[8,{low:5},'demand'],[4,{close:10},'supply'],
    [8,{close:10},'demand'],[2,{open:15},'supply'],[6,{open:5},'demand']]){
    const bars=sample();
    Object.assign(bars[i],patch);
    assert.equal(supplyDemandZones(bars,10)[key],null);
  }
});
test('Use the latest valid swing and fall back to an earlier one after invalidation',()=>{
  const bars=sample();
  Object.assign(bars[5],{high:13,low:10,open:11});
  assert.deepEqual(supplyDemandZones(bars,10).supply,{from:time(5),to:time(9),high:13,low:11});
  Object.assign(bars[9],{high:14,close:14});
  assert.deepEqual(supplyDemandZones(bars,10).supply,supply);
});
test('Invalid candles and unsupported lookbacks are rejected',()=>{
  for(const count of [9,11,301,10.5,'10'])assert.equal(supplyDemandZones(sample(),count),null);
  const bars=sample();
  bars[8].time=bars[7].time;
  assert.equal(supplyDemandZones(bars,10),null);
});
