import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGroupConflict}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Group conflict compares both feasible relaxations while retaining requested minimums',()=>{
 const reply=describeGroupConflict({goalsAtPeriods:3,periodsAtGoals:1},5,4);
 assert.match(reply,/5 goals and 4 shared periods.*keeping 4 shared periods allows up to 3 goals.*keeping 5 goals allows up to 1 shared period\..*minimums are unchanged/i);
});
test('Group conflict suppresses unavailable choices and distinguishes mutually infeasible requirements',()=>{
 const reply=describeGroupConflict({goalsAtPeriods:0,periodsAtGoals:2},4,3);
 assert.match(reply,/keeping 4 goals allows up to 2 shared periods/i);
 assert.doesNotMatch(reply,/keeping 3 shared periods|0 goals/i);
 assert.match(describeGroupConflict({goalsAtPeriods:0,periodsAtGoals:0},4,3),/relaxing just one minimum would not be enough/i);
});
test('Group conflict does not invent alternatives from invalid numbers or satisfied constraints',()=>{
 for(const info of [null,{goalsAtPeriods:'private',periodsAtGoals:1},{goalsAtPeriods:4,periodsAtGoals:1},{goalsAtPeriods:1,periodsAtGoals:-1}]){
  assert.match(describeGroupConflict(info,4,3),/could not verify/i);
 }
});
