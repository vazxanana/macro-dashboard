import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {wickSweeps}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const sample=(length=11)=>Array.from({length},(_,i)=>({time:i+1,open:10,close:10,high:12,low:8}));
test('Sweeps report the preceding range in time order and exclude the live candle',()=>{
  const data=sample();
  data[5].high=13;
  data[6].low=7;
  Object.assign(data[7],{high:14,low:6,close:11});
  Object.assign(data[10],{high:16,low:4});
  assert.deepEqual(wickSweeps(data,5,5),[
    {time:6,price:10,side:'down',high:12,low:8},
    {time:7,price:10,side:'up',high:13,low:8},
    {time:8,price:11,side:'both',high:13,low:7}
  ]);
});
test('Equal wicks and closes at or outside either boundary never qualify',()=>{
  for(const close of [7,8,12,13]){
    const data=sample();
    Object.assign(data[5],{high:14,low:6,close});
    assert.deepEqual(wickSweeps(data,5,5),[]);
  }
  const data=sample();
  data[0].high=15;
  data[6].high=14;
  assert.deepEqual(wickSweeps(data,5,5),[{time:7,price:10,side:'down',high:12,low:8}]);
});
test('Both windows require complete validated history up to the supported maximum',()=>{
  const data=sample(601);
  assert.deepEqual(wickSweeps(data,300,300),[]);
  assert.equal(wickSweeps(data.slice(1),300,300),null);
  for(const n of [4,301,5.5,'5']){
    assert.equal(wickSweeps(data,n,5),null);
    assert.equal(wickSweeps(data,5,n),null);
  }
  for(const patch of [{time:1},{low:0},{open:13},{close:NaN},{high:9}]){
    const bad=sample();
    Object.assign(bad[2],patch);
    assert.equal(wickSweeps(bad,5,5),null);
  }
});
