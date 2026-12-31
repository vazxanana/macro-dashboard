import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {repeatedLevels}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=(count=20)=>Array.from({length:count+1},(_,i)=>({time:i+1,open:50,close:50,high:51,low:49}));
test('Repeated levels use strict pivots, completed range tolerance and independent first touches',()=>{
  const data=bars(10);
  data[2].high=75;data[6].high=74;data[3].low=25;data[7].low=26;
  Object.assign(data[10],{high:10000,close:1000});
  assert.deepEqual(repeatedLevels(data,10,2),{from:1,to:10,
    support:{low:25,high:26,hits:2,from:4},resistance:{low:74,high:75,hits:2,from:3}});
  data[2].high=76;data[4].low=25;
  assert.equal(repeatedLevels(data,10,2),null);
});
test('A later closing break discards earlier touches but allows a new cluster',()=>{
  const data=bars();
  for(const i of [2,6,12,16])data[i].high=80;
  Object.assign(data[9],{high:90,close:85});
  assert.deepEqual(repeatedLevels(data,20,2).resistance,{low:80,high:80,hits:2,from:13});
  assert.equal(repeatedLevels(data,20,3),null);
  data[9].close=80;
  assert.equal(repeatedLevels(data,20,3).resistance.hits,4);
});
test('Most touches win before distance, and only levels strictly on the correct side qualify',()=>{
  const data=bars();
  for(const i of [2,5,8])data[i].low=10;
  for(const i of [11,14])data[i].low=40;
  assert.equal(repeatedLevels(data,20,2).support.low,10);
  data[8].low=49;
  assert.equal(repeatedLevels(data,20,2).support.low,40);
  Object.assign(data[19],{close:40,low:40});
  assert.equal(repeatedLevels(data,20,2).support.low,10);
});
test('Reject invalid windows, insufficient history and malformed live bars',()=>{
  const data=bars(10);
  data[2].high=data[6].high=75;
  for(const [count,hits] of [[9,2],[300,2],[10,1],[10,6],[10,2.5],[11,2]])assert.equal(repeatedLevels(data,count,hits),null);
  data[10].time=data[9].time;
  assert.equal(repeatedLevels(data,10,2),null);
});
