import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeRecoveryBudget}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const budget={spent:3,remaining:5,allowed:1};
test('Recovery summary distinguishes verified work and the original remaining budget from a smaller retry limit',()=>{
 assert.match(describeRecoveryBudget(budget),/already verified, 3 additions.*remaining under the original limit, 5 of 8.*retry limit, 1 addition\./i);
});
test('Recovery summary handles exhausted and zero budgets',()=>{
 for(const spent of [0,1,8]){
  const reply=describeRecoveryBudget({spent,remaining:0,allowed:0});
  assert.match(reply,new RegExp('0 of '+spent+'.*retry limit, 0 additions','i'));
 }
});
test('Recovery summary refuses invalid counts and retry limits above the available additions',()=>{
 for(const patch of [{spent:-1},{remaining:6},{allowed:6},{spent:2.5},{allowed:'private'},{remaining:NaN}]){
  assert.match(describeRecoveryBudget({...budget,...patch}),/could not verify/i);
 }
 assert.match(describeRecoveryBudget(null),/could not verify/i);
});
