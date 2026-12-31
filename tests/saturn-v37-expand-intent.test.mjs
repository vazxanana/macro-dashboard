import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {expandSurveyIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Expanding the survey requires an explicit request for a cheaper plan',()=>{
  assert.deepEqual(expandSurveyIntent('check the remaining charts for a cheaper plan'),{mode:'expandSurvey'});
  assert.deepEqual(expandSurveyIntent('Check the REMAINING charts for a cheaper plan?'),{mode:'expandSurvey'});
});
test('Incomplete, negated and chained survey requests do not expand the search',()=>{
  for(const input of [null,{},'check the remaining charts','do not check the remaining charts for a cheaper plan',
    'check the remaining charts for a cheaper plan and apply','check the remaining charts for a cheaper plan??'])
    assert.equal(expandSurveyIntent(input),null);
});
