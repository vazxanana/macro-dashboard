import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bandEvents,fitBandWidth}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=values=>values.map((close,i)=>({time:i+1,close}));
const data=bars([10,10,10,10,10,15,5,10,10,10,30]);
test('Band events count only new breaks on completed bars and retain time and direction',()=>{
  assert.deepEqual(bandEvents(data,5,1,5),[{time:6,price:15,side:'up'},{time:7,price:5,side:'down'}]);
  assert.deepEqual(bandEvents(data,5,2,5),[]);
  assert.deepEqual(fitBandWidth(data,5,5,2),{multiplier:1.5,breaks:2});
});
test('Fit chooses the smallest count error, then proximity to two, then the wider multiplier',()=>{
  const tie=bars([12,13,14,14,13,14,14,12,10,14,13,14,14,13]);
  assert.deepEqual([1.5,2,2.5].map(n=>bandEvents(tie,8,n,5).length),[0,1,0]);
  assert.deepEqual(fitBandWidth(tie,8,5,0),{multiplier:2.5,breaks:0});
  assert.deepEqual(fitBandWidth(tie,8,5,5),{multiplier:0.5,breaks:2});
  assert.deepEqual(fitBandWidth(bars(Array(601).fill(20)),300,300,0),{multiplier:2,breaks:0});
});
test('Band events and fitting reject invalid windows or insufficient history',()=>{
  for(const n of [4,301,5.5,'5']){
    assert.equal(bandEvents(data,5,1,n),null);
    assert.equal(fitBandWidth(data,5,n,0),null);
  }
  for(const target of [-1,6,1.5,'1'])assert.equal(fitBandWidth(data,5,5,target),null);
  assert.equal(fitBandWidth(data.slice(1),5,5,1),null);
  assert.equal(bandEvents(data,5,0.75,5),null);
  assert.equal(fitBandWidth(data,4,5,0),null);
});
