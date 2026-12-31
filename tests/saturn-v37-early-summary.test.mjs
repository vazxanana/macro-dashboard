import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeEarlySurvey}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Early survey states visited and unchecked counts and warns about cheaper alternatives',()=>{
  assert.match(describeEarlySurvey(2,10),/visited 2 of 10 charts.*8 unchecked charts may offer a cheaper plan/);
  assert.match(describeEarlySurvey(9,10),/visited 9 of 10 charts.*1 unchecked chart may offer a cheaper plan/);
});
test('Full surveys and invalid counts never produce an early survey warning',()=>{
  for(const pair of [[2,2],[10,10],[4,3],[1,2],[2,11],[2.5,4],[2,3.5],['2',3],[2,null],[2,NaN]]){
    assert.equal(describeEarlySurvey(...pair),'');
  }
});
