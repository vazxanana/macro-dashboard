import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {compareReserveIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Free-space comparisons retain the requested minimums and optional limit',()=>{
  assert.deepEqual(compareReserveIntent('compare free space to match at least three durations across three due goals with up to five additions'),
    {mode:'solveDue',minGoals:3,minPeriods:3,limit:5,compareReserve:true});
  assert.deepEqual(compareReserveIntent('Compare free space to match at least 1 duration across 2 due goals?'),
    {mode:'solveDue',minGoals:2,minPeriods:1,limit:null,compareReserve:true});
});
test('Free-space choices convert spoken and numeric options to zero-based indices',()=>{
  for(const [value,index] of [['1',0],['two',1],['nine',8],['9!',8]])
    assert.deepEqual(compareReserveIntent('USE space option '+value),{mode:'spacePick',index});
});
test('Free-space commands reject invalid requests and unrelated tails',()=>{
  for(const input of [null,{},'compare free space to match at least 12 durations across 2 due goals',
    'compare free space to match at least three durations across three due goals and apply',
    ...['0','10','ten','02','one now','two then approve'].map(value=>'use space option '+value)])
    assert.equal(compareReserveIntent(input),null);
});
