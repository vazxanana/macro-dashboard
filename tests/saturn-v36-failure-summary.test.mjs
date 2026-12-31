import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeGoalFailure}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Unchanged goal source allows a retry or an alternative chart',()=>{
 assert.match(describeGoalFailure('unchanged'),/unverified.*starting chart.*unchanged.*retry goal visit.*show alternative goal charts.*within 2 minutes/i);
});
test('Other failed goal visits explain the issue and offer only a recheck',()=>{
 for(const [state,reason] of Object.entries({unavailable:/unavailable/,panel:/panel/,edited:/settings changed/,interval:/different interval/,diverted:/different chart/,arrived:/error.*destination is visible/})){
  const reply=describeGoalFailure(state);
  assert.match(reply,reason);
  assert.match(reply,/unverified.*check failed goal visit.*within 2 minutes/i);
  assert.doesNotMatch(reply,/retry|alternative|successful|completed/i);
 }
});
test('Unknown failure states never leak arbitrary text or offer a retry',()=>{
 for(const state of [null,'private','constructor',{}]){
  const reply=describeGoalFailure(state);
  assert.doesNotMatch(reply,/private|constructor|retry/i);
  assert.match(reply,/check failed goal visit/i);
 }
});
