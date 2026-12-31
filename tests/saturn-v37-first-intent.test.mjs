import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {firstFeasibleIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='Stop at the first fit and match at least three durations across three due goals';
const expected={mode:'solveDue',minPeriods:3,minGoals:3,limit:null,firstFit:true};
test('First fit retains explicit budgets, reserves and market constraints',()=>{
  for(const [suffix,options] of [['',{}],[' with up to five additions leaving two slots free',{limit:5,reserve:2}],
    [' including silver',{requiredMarkets:['xag']}],[' without opening oil',{excluded:['wtico']}],
    [' including silver without opening oil skipping up to 2 unreachable markets!',{requiredMarkets:['xag'],excluded:['wtico'],autoSkip:2}]])
    assert.deepEqual(firstFeasibleIntent(base+suffix),{...expected,...options});
});
test('First fit rejects incompatible optimization and unrelated requests',()=>{
  const max=' leaving as many slots free as possible';
  for(const input of [null,{},'stop at the first fit and apply','match at least 2 durations across 3 due goals',
    base+max,base+max+' including silver',base+max+' skipping up to one unreachable market',
    base+' including gold without opening XAU/USD',base+' with up to 9 additions',base+' and apply'])
    assert.equal(firstFeasibleIntent(input),null);
});
