import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {blendCrossings}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const parts=[{type:'sma',period:2,weight:50},{type:'sma',period:3,weight:50}];
const bars=values=>values.map((close,i)=>({time:i+1,close}));
test('Crossings use the preceding blend point, permit departure from equality and ignore the live bar',()=>{
  const data=bars([10,10,10,11,11,11,9,11,9]);
  assert.deepEqual(blendCrossings(data,parts,5),[
    {time:4,price:11,side:'up'},{time:7,price:9,side:'down'},{time:8,price:11,side:'up'}
  ]);
  assert.equal(blendCrossings(data.slice(1),parts,5),null);
});
test('No events for a touch alone or moves outside the completed window',()=>{
  assert.deepEqual(blendCrossings(bars([10,10,10,12,12,12,12,12,12,9]),parts,5),[]);
  assert.deepEqual(blendCrossings(bars([10,10,10,9,9,9,9,9,11]),parts,5),[{time:4,price:9,side:'down'}]);
});
test('The 300-bar window aligns with the latest completed closes in a long series',()=>{
  const data=bars([...Array(1500).fill(20),22,19]);
  assert.deepEqual(blendCrossings(data,parts,300),[{time:1501,price:22,side:'up'}]);
});
test('Invalid windows, inputs and malformed completed bars fail safely',()=>{
  const data=bars(Array(305).fill(10));
  for(const n of [4,301,'5',5.5])assert.equal(blendCrossings(data,parts,n),null);
  assert.equal(blendCrossings(null,parts,5),null);
  assert.equal(blendCrossings(data,[],5),null);
  data.at(-2).close=0;
  assert.equal(blendCrossings(data,parts,5),null);
});
