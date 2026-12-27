import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {nextGoalIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Asking about the next goal chart is distinct from opening it',()=>{
 assert.deepEqual(nextGoalIntent('Which goal chart is next?'),{mode:'show'});
 assert.deepEqual(nextGoalIntent('  Open next  goal chart. '),{mode:'open'});
});
test('Goal option numbers map to zero-based indices from one through ten',()=>{
 for(let n=1;n<=10;n++)assert.deepEqual(nextGoalIntent('open goal option '+n),{mode:'choose',index:n-1});
 for(const invalid of ['0','11','02','-1','2.5','two'])assert.equal(nextGoalIntent('open goal option '+invalid),null);
});
test('Goal navigation rejects incomplete, negated and chained instructions',()=>{
 for(const invalid of [null,{},123,'open goal option','open next chart','do not open next goal chart',
  'which goal chart is next then open it','open goal option 2 and 3','open next goal chart and apply'])
  assert.equal(nextGoalIntent(invalid),null);
});
