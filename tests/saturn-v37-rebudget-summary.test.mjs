import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeReplacementGap}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gap={limit:2,minimum:3,rows:[{cost:3,notes:'private'}]};
test('Replacement gap explains the increase and offers an explicit review',()=>{
  const text=describeReplacementGap(gap);
  assert.match(text,/minimum replacement budget is 3 additions, 1 more than your limit of 2/);
  assert.match(text,/Say “compare with the minimum replacement budget” to review 1 option\. No edits made\./);
  assert.doesNotMatch(text,/private/);
});
test('Minimum budget review reports only the four options that can be shown',()=>{
  const text=describeReplacementGap({limit:1,minimum:8,rows:Array.from({length:6},()=>({cost:8}))});
  assert.match(text,/8 additions, 7 more.*review 4 options/);
});
test('No budget hint for missing choices or invalid limits',()=>{
  assert.equal(describeReplacementGap(null),'');
  for(const patch of [{rows:[]},{rows:1},{limit:0},{limit:1.5},{limit:3},{limit:4},{minimum:9},{minimum:'3'}]){
    assert.equal(describeReplacementGap({...gap,...patch}),'');
  }
});
