import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function dueRecoveryBudget\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const budget=runInNewContext(body+'\ndueRecoveryBudget');
const route={limit:5,spent:3,index:1,targets:[{},{}],failed:false,receipts:[{}]};
test('Recovery stays within both requested edits and the remaining original budget',()=>{
  assert.deepEqual({...budget(route,8)},{spent:3,remaining:2,allowed:2});
  assert.deepEqual({...budget(route,1)},{spent:3,remaining:2,allowed:1});
  assert.deepEqual({...budget({...route,spent:5},1)},{spent:5,remaining:0,allowed:0});
  assert.equal(budget({...route,index:0,receipts:[],spent:0},5).allowed,5);
});
test('Recovery rejects failed, completed and inconsistent progress',()=>{
  for(const patch of [{failed:true},{index:2,receipts:[{},{}]},{index:-1},{index:0.5},{targets:[]},
    {targets:Array(5)},{targets:null},{receipts:[]},{receipts:null}])assert.equal(budget({...route,...patch},2),null);
  assert.equal(budget(null,2),null);
});
test('Recovery rejects invalid budget values',()=>{
  for(const value of [0,9,1.5,'2',NaN]){
    assert.equal(budget(route,value),null);
    assert.equal(budget({...route,limit:value,spent:0},1),null);
  }
  for(const spent of [-1,6,0.5,NaN])assert.equal(budget({...route,spent},1),null);
});
