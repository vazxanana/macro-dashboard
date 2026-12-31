import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {skipDueIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Skipping an unreachable market requires an explicit replan request',()=>{
  assert.deepEqual(skipDueIntent('replan without the unreachable market'),{mode:'skipDueMarket'});
  assert.deepEqual(skipDueIntent('Replan without the UNREACHABLE market.'),{mode:'skipDueMarket'});
});
test('Partial, negated and chained replan requests are rejected',()=>{
  for(const input of [null,{},'','replan without the market','do not replan without the unreachable market',
    'replan without the unreachable markets','replan without the unreachable market and apply'])
    assert.equal(skipDueIntent(input),null);
});
