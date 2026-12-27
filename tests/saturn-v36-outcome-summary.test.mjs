import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeDueOutcome}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const result={goals:3,shared:2,missingGoals:0,missingPeriods:0,met:true};
test('Verified outcome distinguishes met requirements from completing goals',()=>{
 assert.match(describeDueOutcome(result),/verified now, 2 shared durations and 3 eligible goals.*both minimums are met.*goal status is unchanged/i);
});
test('Verified outcome names only actual shortfalls, including a zero-coverage result',()=>{
 const both=describeDueOutcome({...result,met:false,goals:0,shared:0,missingGoals:2,missingPeriods:1});
 assert.match(both,/0 shared durations and 0 eligible goals.*short by 1 shared duration and 2 eligible goals.*goal status is unchanged/i);
 assert.match(describeDueOutcome({...result,met:false,missingGoals:1}),/short by 1 eligible goal\./i);
 assert.match(describeDueOutcome({...result,met:false,missingPeriods:3}),/short by 3 shared durations\./i);
});
test('Verified outcome does not trust contradictory or malformed data',()=>{
 for(const patch of [{met:false},{missingPeriods:1},{missingGoals:-1},{shared:'private'},{goals:1.5},{met:'yes'}]){
  assert.match(describeDueOutcome({...result,...patch}),/could not verify.*goal status is unchanged/i);
 }
});
