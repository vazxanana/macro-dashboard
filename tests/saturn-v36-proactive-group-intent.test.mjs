import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {proactiveGroupIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Automatic goal group suggestions have distinct opt-in and opt-out commands',()=>{
 assert.deepEqual(proactiveGroupIntent('Suggest goal groups automatically.'),{mode:'autoGroups'});
 assert.deepEqual(proactiveGroupIntent('STOP GOAL GROUP SUGGESTIONS!'),{mode:'stopAutoGroups'});
});
test('Comparing or skipping a single group is distinct from changing suggestion settings',()=>{
 assert.deepEqual(proactiveGroupIntent('Compare suggested group?'),{mode:'acceptGroup'});
 assert.deepEqual(proactiveGroupIntent('skip suggested group'),{mode:'skipGroup'});
});
test('Goal group suggestion commands reject incomplete, negated and chained requests',()=>{
 for(const text of [null,{},42,'','suggest goal groups','stop group suggestions','do not suggest goal groups automatically',
  'compare suggested group and apply','skip suggested group now','stop goal group suggestions then compare'])
  assert.equal(proactiveGroupIntent(text),null);
});
