import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeLearnedGroup}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Learned priority explains the time window, location and verified majority',()=>{
 const reply=describeLearnedGroup({priority:'goals',count:3,total:5});
 assert.match(reply,/similar group searches on this page.*last 30 minutes.*covering the most goals.*3 of 5 verified decisions.*choose.*manually/i);
});
test('Learned priority distinguishes shared durations from fewer edits',()=>{
 assert.match(describeLearnedGroup({priority:'coverage',count:2,total:3}),/sharing the most study durations/i);
 assert.match(describeLearnedGroup({priority:'edits',count:2,total:2}),/making the fewest additions/i);
});
test('Learned priority rejects ties, unsupported categories and invalid counts',()=>{
 const empty=describeLearnedGroup(null);
 assert.match(empty,/no clear preference/i);
 for(const [count,total] of [[1,1],[2,4],[2,5],[3,2],[4,6],[2.5,3],[2,'3']]){
  assert.equal(describeLearnedGroup({priority:'goals',count,total}),empty);
 }
 for(const priority of ['private','constructor','__proto__'])assert.equal(describeLearnedGroup({priority,count:3,total:5}),empty);
});
