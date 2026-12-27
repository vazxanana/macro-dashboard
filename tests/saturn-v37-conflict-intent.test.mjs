import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {marketConflictIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Market conflict replies identify a single canonical inclusion or exclusion',()=>{
  assert.deepEqual(marketConflictIntent('include silver after all'),{mode:'marketConflict',market:'xag',include:true});
  assert.deepEqual(marketConflictIntent('Keep SILVER excluded!'),{mode:'marketConflict',market:'xag',include:false});
  assert.deepEqual(marketConflictIntent('Include XAU/USD after all.'),{mode:'marketConflict',market:'xau',include:true});
  assert.deepEqual(marketConflictIntent('keep oil excluded'),{mode:'marketConflict',market:'wtico',include:false});
});
test('Unknown markets, ambiguous decisions and chained replies fail closed',()=>{
  for(const input of [null,{},'include silver','keep unknown excluded','include silver and oil after all',
    'keep gold 1h excluded','do not keep silver excluded','include silver after all then apply',
    'include gold after all and keep silver excluded'])assert.equal(marketConflictIntent(input),null);
});
