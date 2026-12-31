import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeExpandedSurvey}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Expanded survey reports the additional checks, improvement and preview replacement',()=>{
  assert.match(describeExpandedSurvey(3,2,1),/checked 1 more chart\. The minimum fell from 3 to 2, saving 1 addition\. This replaces the previous preview/);
  assert.match(describeExpandedSurvey(8,0,8),/checked 8 more charts.*8 to 0, saving 8 additions/);
});
test('An unchanged minimum still supersedes the earlier preview',()=>{
  assert.match(describeExpandedSurvey(1,1,2),/checked 2 more charts.*minimum remains 1 addition\. This replaces the previous preview/);
});
test('Invalid or increasing costs and invalid extra counts produce no comparison',()=>{
  for(const args of [[0,0,1],[9,8,1],[2,3,1],[2,-1,1],[2,1,0],[2,1,9],[2.5,2,1],[2,1.5,1],[2,1,'1']]){
    assert.equal(describeExpandedSurvey(...args),'');
  }
});
