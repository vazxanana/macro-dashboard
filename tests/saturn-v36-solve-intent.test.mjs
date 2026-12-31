import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {solveDueIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Due requests preserve independent minimums and optional budget',()=>{
  for(const [text,minPeriods,minGoals,limit] of [
    ['match at least 3 durations across 3 due goals with up to 4 additions',3,3,4],
    ['Match at least eleven durations across TEN due goals with up to eight additions!',11,10,8],
    ['match at least 11 durations across 10 due goals?',11,10,null],
    ['match at least one duration across 1 due goal with up to one addition.',1,1,1]])
    assert.deepEqual(solveDueIntent(text),{mode:'solveDue',minGoals,minPeriods,limit});
});
test('Due requests reject invalid counts and chained actions',()=>{
  for(const [periods,goals,budget] of [[0,1,1],[12,1,1],['twelve',1,1],[1,11,1],[1,'eleven',1],[1,0,1],
    [1,1,0],[1,1,9],[1,1,'nine'],[1,'02',1],[1,1,'zero']])
    assert.equal(solveDueIntent('match at least '+periods+' durations across '+goals+' due goals with up to '+budget+' additions'),null);
  for(const text of [null,{},'match at least 2 durations across 3 due goals and apply','match at least 2 durations across 3 due goals with up to'])
    assert.equal(solveDueIntent(text),null);
});
