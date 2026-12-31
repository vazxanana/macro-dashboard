import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalPreferenceIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Preferred goal options map one-based choices to zero-based indices',()=>{
 for(let n=1;n<=10;n++)assert.deepEqual(goalPreferenceIntent('Prefer goal option '+n+' from here.'),{mode:'prefer',index:n-1});
 for(const bad of ['0','11','02','1.5','two'])assert.equal(goalPreferenceIntent('prefer goal option '+bad+' from here'),null);
});
test('Review and forget preferences are distinct local commands',()=>{
 assert.deepEqual(goalPreferenceIntent('Review goal preference here?'),{mode:'reviewPreference'});
 assert.deepEqual(goalPreferenceIntent('FORGET GOAL PREFERENCE HERE!'),{mode:'forgetPreference'});
});
test('Goal preferences reject missing scope, negations and chained requests',()=>{
 for(const text of [null,{},42,'','prefer goal option 2','forget goal preference','review goal preference everywhere',
  'do not forget goal preference here','prefer goal option 2 from here and open it','review goal preference here then forget'])
  assert.equal(goalPreferenceIntent(text),null);
});
