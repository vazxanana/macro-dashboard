import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sharedZones}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const supply=Object.freeze({from:10,to:20,low:30,high:40});
const demand=Object.freeze({from:12,to:20,low:10,high:20});
const first=Object.freeze({supply,demand});
const second=Object.freeze({supply:{from:2,to:9,low:35,high:42},demand:{from:1,to:9,low:8,high:18}});
test('Shared price bands retain each first-chart anchor regardless of other timestamps',()=>{
  assert.deepEqual(sharedZones(first,second),{supply:{...supply,low:35},demand:{...demand,high:18}});
  assert.deepEqual(sharedZones(second,first),{supply:{...second.supply,high:40},demand:{...second.demand,low:10}});
});
test('Only same-side positive-width overlap counts, and missing sides produce null entries',()=>{
  assert.deepEqual(sharedZones(first,{supply:false,demand}),{supply:null,demand});
  assert.deepEqual(sharedZones({supply,demand:null},second),{supply:{...supply,low:35},demand:null});
  assert.equal(sharedZones(first,{supply:demand,demand:supply}),null);
  assert.equal(sharedZones(first,{supply:{...supply,low:40,high:45},demand:null}),null);
});
test('Invalid prices and timestamps reject the whole comparison even with another valid match',()=>{
  for(const patch of [{low:0},{low:40},{high:NaN},{high:Infinity},{from:0},{from:21},{to:10},{to:20.5}]){
    assert.equal(sharedZones(first,{supply:{...supply,...patch},demand}),null);
  }
  for(const value of [null,undefined,{},false,{supply,demand:true}])assert.equal(sharedZones(value,first),null);
});
