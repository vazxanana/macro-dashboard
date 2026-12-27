import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {groupRescueIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Group rescue distinguishes finding alternatives from selecting one',()=>{
  assert.deepEqual(groupRescueIntent('Find a way to keep both minimums?'),{mode:'rescueGroups'});
  for(const [index,word] of ['one','two','three'].entries()){
    assert.deepEqual(groupRescueIntent('USE group alternative '+word+'!'),{mode:'rescuePick',index});
    assert.deepEqual(groupRescueIntent('use group alternative '+(index+1)),{mode:'rescuePick',index});
  }
});
test('Group rescue rejects invalid options and extra instructions',()=>{
  for(const text of [null,{},42,'find a way to keep both minimums and apply','use group alternative',
    ...['0','4','four','02','2.5','two then apply'].map(value=>'use group alternative '+value)])
    assert.equal(groupRescueIntent(text),null);
});
