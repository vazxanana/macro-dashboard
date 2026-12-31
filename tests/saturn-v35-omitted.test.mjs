import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {omittedIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const resume='resume deferred studies with up to ';
test('Omitted studies support separate explanation and review requests',()=>{
 assert.deepEqual(omittedIntent('Why were studies omitted?'),{action:'omitted'});
 assert.deepEqual(omittedIntent('  Review  deferred studies. '),{action:'reviewStudies'});
});
test('Resuming deferred studies accepts an explicit addition cap from zero through eight',()=>{
 for(let limit=0;limit<=8;limit++)
  assert.deepEqual(omittedIntent(resume+limit+(limit===1?' addition':' additions')),{action:'resumeStudies',limit});
});
test('Deferred study commands reject chained requests, unrelated chart actions and invalid budgets',()=>{
 for(const value of ['9','08','-1','2.5','10','two'])assert.equal(omittedIntent(resume+value+' additions'),null);
 for(const text of [null,{},123,'','why were studies omitted and apply','review deferred charts','resume deferred studies',
  'review deferred studies then apply','do not review deferred studies',resume+'2 additions then run'])
  assert.equal(omittedIntent(text),null);
});
