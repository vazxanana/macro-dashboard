import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {usualReserveIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Usual space retains requested minimums and optional addition budget',()=>{
  assert.deepEqual(usualReserveIntent('match at least three durations across three due goals with up to five additions keeping my usual space'),
    {mode:'solveDue',minGoals:3,minPeriods:3,limit:5,usualReserve:true});
  assert.deepEqual(usualReserveIntent('Match at least 1 duration across 2 due goals keeping MY usual space?'),
    {mode:'solveDue',minGoals:2,minPeriods:1,limit:null,usualReserve:true});
});
test('Usual space requires a complete goal request with no extra commands',()=>{
  const prefix='match at least 2 durations across 3 due goals',suffix=' keeping my usual space';
  for(const input of [null,{},prefix,suffix,prefix+'.'+suffix,prefix+suffix+' and apply',
    prefix+' with up to 9 additions'+suffix,prefix+' leaving two slots free'+suffix])
    assert.equal(usualReserveIntent(input),null);
});
