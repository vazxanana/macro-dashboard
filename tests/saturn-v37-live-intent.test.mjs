import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {liveReplacementIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Replacement comparison and preview accept explicit spoken or numeric choices',()=>{
  assert.deepEqual(liveReplacementIntent('Compare replacement charts?'),{mode:'compareReplacements'});
  for(const [index,word] of ['one','two','three','four'].entries()){
    assert.deepEqual(liveReplacementIntent('Preview replacement '+word+'!'),{mode:'pickReplacement',index});
    assert.deepEqual(liveReplacementIntent('preview replacement '+(index+1)),{mode:'pickReplacement',index});
  }
});
test('Invalid replacement numbers and chained actions fail closed',()=>{
  for(const input of [null,{},'compare replacement charts and apply','preview replacement',
    ...['0','5','five','02','2.5','one or two','two then approve'].map(value=>'preview replacement '+value)])
    assert.equal(liveReplacementIntent(input),null);
});
