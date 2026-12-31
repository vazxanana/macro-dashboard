import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {groupLearningIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Group priority learning and forgetting are distinct explicit requests',()=>{
 assert.deepEqual(groupLearningIntent('Learn my group priorities.'),{mode:'learnGroups'});
 assert.deepEqual(groupLearningIntent('FORGET MY GROUP PRIORITIES!'),{mode:'forgetGroups'});
});
test('Reviewing a learned priority does not request its use',()=>{
 assert.deepEqual(groupLearningIntent('Review learned group priority?'),{mode:'reviewGroups'});
 assert.deepEqual(groupLearningIntent('use learned group priority'),{mode:'useGroups'});
});
test('Group learning rejects incomplete, negated and chained requests',()=>{
 for(const text of [null,{},42,'','learn group priorities','forget my group priority','do not learn my group priorities',
  'review learned group priority and apply','use learned group priority now','forget my group priorities then learn'])
  assert.equal(groupLearningIntent(text),null);
});
