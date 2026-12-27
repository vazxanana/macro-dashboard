import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSpaceOptions}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const point=(cost,reserve)=>({cost,reserve});

test('Space options compare each step with its immediate predecessor',()=>{
  const text=describeSpaceOptions([point(0,0),point(1,3),point(8,10)]);
  assert.match(text,/Option 1\. 0 additions for 0 free slots per chart/);
  assert.match(text,/Option 2\. 1 addition for 3 free slots.*1 extra addition for 3 extra slots/);
  assert.match(text,/Option 3\. 8 additions for 10 free slots.*7 extra additions for 7 extra slots/);
  assert.match(text,/“use space option” followed by the option number\. No edits made\./);
});
test('A lone option has no implied comparison',()=>{
  const text=describeSpaceOptions([point(2,1)]);
  assert.match(text,/2 additions for 1 free slot per chart/);
  assert.doesNotMatch(text,/Compared|extra/);
});
test('Invalid or dominated options never offer a selection',()=>{
  for(const points of [null,[],[null],[point(0,1),point(0,2)],[point(2,1),point(1,2)],
    [point(1,2),point(2,2)],[point(1,2),point(2,1)],[point(0,11)],[point(9,1)],
    [point(-1,2)],[point(1,-1)],[point(0.5,2)],[point(1,'2')]]){
    assert.equal(describeSpaceOptions(points),'');
  }
});
