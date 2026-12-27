import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {dueResumeIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Due comparisons distinguish resuming from returning',()=>{
 assert.deepEqual(dueResumeIntent('resume due comparison'),{mode:'resumeDue'});
 assert.deepEqual(dueResumeIntent('return from due comparison'),{mode:'returnDue'});
});
test('Due comparison commands accept speech casing and final punctuation',()=>{
 assert.deepEqual(dueResumeIntent(' RESUME DUE COMPARISON! '),{mode:'resumeDue'});
 assert.deepEqual(dueResumeIntent('Return from due comparison.'),{mode:'returnDue'});
});
test('Due comparison commands reject incomplete, negated and chained actions',()=>{
 for(const text of [null,{},42,'','resume comparison','return from goal chart','do not resume due comparison',
  'return from due comparison now','resume due comparison and apply','resume due comparison. Return from due comparison.'])
  assert.equal(dueResumeIntent(text),null);
});
