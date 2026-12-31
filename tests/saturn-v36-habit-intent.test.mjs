import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalHabitIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Routine match questions stay distinct from requests to open the usual chart',()=>{
 assert.deepEqual(goalHabitIntent('which goal chart fits my routine'),{mode:'habit'});
 assert.deepEqual(goalHabitIntent('open my usual goal chart'),{mode:'usual'});
});
test('Goal habit requests tolerate speech casing and final punctuation',()=>{
 assert.deepEqual(goalHabitIntent('Which goal chart fits my routine?'),{mode:'habit'});
 assert.deepEqual(goalHabitIntent(' OPEN MY USUAL GOAL CHART! '),{mode:'usual'});
});
test('Goal habit requests reject negations, nearby commands and unrelated tails',()=>{
 for(const text of [null,{},42,'','open my usual chart','open next goal chart','do not open my usual goal chart',
  'which goal chart fits my routine then open it','open my usual goal chart and apply'])
  assert.equal(goalHabitIntent(text),null);
});
