import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeLearnedSpace}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const choice={index:0,reserve:1,count:2,total:3};

test('A strict majority explains the numbered suggestion and offers a preview',()=>{
  const text=describeLearnedSpace(choice);
  assert.match(text,/suggest option 1.*1 free slot per chart.*2 of your last 3 decisions/);
  assert.match(text,/“use my usual space” to preview/);
});
test('A repeated reserve can be zero or ten',()=>{
  assert.match(describeLearnedSpace({...choice,reserve:0,total:2}),/0 free slots per chart.*2 of your last 2/);
  assert.match(describeLearnedSpace({index:8,reserve:10,count:3,total:5}),/option 9.*10 free slots.*3 of your last 5/);
});
test('No hint for a tie, insufficient history or invalid option',()=>{
  assert.equal(describeLearnedSpace(null),'');
  for(const patch of [{count:1,total:1},{total:4},{total:5},{count:4},{count:4,total:6},{total:2.5},
    {count:2.5},{reserve:'1'},{reserve:-1},{reserve:11},{index:9},{index:-1},{index:0.5}]){
    assert.equal(describeLearnedSpace({...choice,...patch}),'');
  }
});
