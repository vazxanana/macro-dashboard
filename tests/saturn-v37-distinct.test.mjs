import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {distinctPresetSlots}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const box={kind:'box',count:20};
const parts=[{type:'ema',period:10,weight:60},{type:'sma',period:20,weight:40}];
const blend={kind:'blend',count:20,parts};
test('The lowest numbered equivalent slot wins regardless of insertion order or blend order',()=>{
  const store=new Map([[5,blend],[4,{...box,high:9}],[3,{...box,count:21}],[2,box],[1,{...blend,parts:parts.slice().reverse()}]]);
  assert.deepEqual(distinctPresetSlots(store),{slots:[1,2,3],duplicates:[4,5]});
  assert.deepEqual([...store.keys()],[5,4,3,2,1]);
});
test('Empty and sparse stores are valid and repeated duplicates stay sorted',()=>{
  assert.deepEqual(distinctPresetSlots(new Map()),{slots:[],duplicates:[]});
  assert.deepEqual(distinctPresetSlots(new Map([[5,box],[2,box],[3,box]])),{slots:[2],duplicates:[3,5]});
});
test('Any invalid slot or recipe invalidates the store',()=>{
  for(const value of [null,{},new Map([[2,box],[4,{}]]),new Map([[1,null]]),new Map(Array.from({length:6},(_,i)=>[i+1,box]))]){
    assert.equal(distinctPresetSlots(value),null);
  }
  for(const key of [0,6,'1',2.5])assert.equal(distinctPresetSlots(new Map([[key,box]])),null);
});
