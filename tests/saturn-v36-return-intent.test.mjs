import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalReturnIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Goal return distinguishes checking the origin, requesting a return and confirming it',()=>{
 assert.deepEqual(goalReturnIntent('where did my goal visit start'),{mode:'locate'});
 assert.deepEqual(goalReturnIntent('return from goal chart'),{mode:'return'});
 assert.deepEqual(goalReturnIntent('confirm goal return'),{mode:'confirm'});
});
test('Goal return tolerates speech casing and final punctuation',()=>{
 assert.deepEqual(goalReturnIntent('Where did my goal visit start?'),{mode:'locate'});
 assert.deepEqual(goalReturnIntent('Return from goal chart.'),{mode:'return'});
 assert.deepEqual(goalReturnIntent('CONFIRM GOAL RETURN!'),{mode:'confirm'});
});
test('Goal return rejects unrelated, incomplete, negated and chained requests',()=>{
 for(const text of [null,{},123,'','return','confirm return','return to goal chart','do not confirm goal return',
  'return from goal chart and apply','where did my goal visit start then return','confirm goal return now'])
  assert.equal(goalReturnIntent(text),null);
});
