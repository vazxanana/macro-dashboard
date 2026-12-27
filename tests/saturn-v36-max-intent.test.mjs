import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {maximizeReserveIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Maximum free slots preserve the goal request and optional addition budget',()=>{
  assert.deepEqual(maximizeReserveIntent('match at least three durations across three due goals with up to 5 additions leaving as many slots free as possible'),
    {mode:'solveDue',minPeriods:3,minGoals:3,limit:5,maximizeReserve:true});
  assert.deepEqual(maximizeReserveIntent('Match at least 1 duration across ten due goals LEAVING as many slots free as possible?'),
    {mode:'solveDue',minPeriods:1,minGoals:10,limit:null,maximizeReserve:true});
});
test('Maximum free slots reject fixed reserves, invalid budgets and extra instructions',()=>{
  const prefix='match at least 2 durations across 4 due goals',suffix=' leaving as many slots free as possible';
  for(const input of [null,{},prefix,suffix,prefix+'.'+suffix,prefix+suffix+' and apply',prefix+' leaving two slots free',
    prefix+' with up to 9 additions'+suffix,prefix+' leaving as many slots free'])
    assert.equal(maximizeReserveIntent(input),null);
});
