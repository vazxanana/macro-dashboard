import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalRoutineIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Goal routine comparison is separate from previewing the best match',()=>{
 assert.deepEqual(goalRoutineIntent('Compare routines for my goals?'),{mode:'compare'});
 assert.deepEqual(goalRoutineIntent('  Preview best  goal routine.'),{mode:'best'});
});
test('Goal routine previews accept only the four numbered slots',()=>{
 for(let slot=1;slot<=4;slot++)assert.deepEqual(goalRoutineIntent('preview goal routine '+slot),{mode:'pick',slot});
 for(const invalid of ['0','5','01','2.5','-1','one',''])assert.equal(goalRoutineIntent('preview goal routine '+invalid),null);
});
test('Goal routine requests reject negations, similar commands and extra actions',()=>{
 for(const invalid of [null,{},0,'preview routine 2 here','compare routines for my goals and apply','do not preview best goal routine',
  'preview goal routine 2 then run','preview best goal routine 1','compare routines for my goal'])
  assert.equal(goalRoutineIntent(invalid),null);
});
