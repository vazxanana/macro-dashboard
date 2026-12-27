import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {reserveDueIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Goal matching preserves budget and reserves spoken free slots',()=>{
  assert.deepEqual(reserveDueIntent('match at least three durations across three due goals with up to 5 additions leaving two slots free'),
    {mode:'solveDue',minPeriods:3,minGoals:3,limit:5,reserve:2});
});
test('Reservation does not require an addition budget',()=>{
  for(const [term,reserve] of [['ONE slot',1],['9 slots',9],['nine slots',9]])
    assert.deepEqual(reserveDueIntent('Match at least 2 durations across 4 due goals leaving '+term+' free?'),
      {mode:'solveDue',minPeriods:2,minGoals:4,limit:null,reserve});
});
test('Invalid reservation, prefix, or chained command fails closed',()=>{
  const prefix='match at least 2 durations across 4 due goals';
  for(const input of [null,{},prefix,'leaving two slots free',prefix+'. leaving two slots free',prefix+' leaving two slots free then apply',
    prefix+' with up to 9 additions leaving 1 slot free',...['0','10','ten','02','1.5'].map(n=>prefix+' leaving '+n+' slots free')])
    assert.equal(reserveDueIntent(input),null);
});
