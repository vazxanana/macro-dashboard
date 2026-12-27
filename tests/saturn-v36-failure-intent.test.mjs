import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalFailureIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Failed visits distinguish checking, retrying and viewing alternatives',()=>{
 assert.deepEqual(goalFailureIntent('retry goal visit'),{mode:'retryVisit'});
 assert.deepEqual(goalFailureIntent('show alternative goal charts'),{mode:'alternatives'});
 assert.deepEqual(goalFailureIntent('check failed goal visit'),{mode:'checkVisit'});
});
test('Failed visit requests tolerate casing and final punctuation',()=>{
 assert.deepEqual(goalFailureIntent('Retry goal visit!'),{mode:'retryVisit'});
 assert.deepEqual(goalFailureIntent('SHOW ALTERNATIVE GOAL CHARTS.'),{mode:'alternatives'});
 assert.deepEqual(goalFailureIntent(' Check failed goal visit? '),{mode:'checkVisit'});
});
test('Failed visit commands reject unrelated, negated and chained instructions',()=>{
 for(const text of [null,{},42,'','retry','show alternative charts','check goal visit','do not retry goal visit',
  'check failed goal visit then retry','show alternative goal charts and open one','retry goal visit now'])
  assert.equal(goalFailureIntent(text),null);
});
