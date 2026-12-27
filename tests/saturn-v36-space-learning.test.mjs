import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {spaceLearningIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Learning, forgetting and using usual chart space are distinct requests',()=>{
  assert.deepEqual(spaceLearningIntent('Learn my chart space choices.'),{mode:'learnSpace'});
  assert.deepEqual(spaceLearningIntent('FORGET my chart space choices!'),{mode:'forgetSpace'});
  assert.deepEqual(spaceLearningIntent('use my usual space'),{mode:'usualSpace'});
});
test('Chart space learning rejects negated, partial and chained commands',()=>{
  for(const input of [null,{},'','do not learn my chart space choices','forget my chart space',
    'forget my chart space choices then use my usual space','use my usual space and apply'])
    assert.equal(spaceLearningIntent(input),null);
});
