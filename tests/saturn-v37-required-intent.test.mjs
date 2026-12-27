import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {requiredMarketsIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='match at least three durations across three due goals';
const expected={mode:'solveDue',minGoals:3,minPeriods:3,limit:null};
test('Required markets resolve aliases with optional exclusions and retain conflicts',()=>{
  assert.deepEqual(requiredMarketsIntent(base+' including silver and EURUSD without opening oil'),
    {...expected,requiredMarkets:['xag','eurusd'],excluded:['wtico']});
  assert.deepEqual(requiredMarketsIntent(base+' including Gold without opening XAU/USD!'),
    {...expected,requiredMarkets:['xau'],excluded:['xau']});
  assert.deepEqual(requiredMarketsIntent(base+' including silver, EURUSD, oil, and gold'),
    {...expected,requiredMarkets:['xag','eurusd','wtico','xau']});
});
test('Required markets preserve budget and space options',()=>{
  assert.deepEqual(requiredMarketsIntent(base+' with up to five additions leaving two slots free including oil'),
    {...expected,limit:5,reserve:2,requiredMarkets:['wtico']});
  assert.deepEqual(requiredMarketsIntent(base+' leaving as many slots free as possible including silver without opening gold and oil'),
    {...expected,maximizeReserve:true,requiredMarkets:['xag'],excluded:['xau','wtico']});
});
test('Invalid lists and chained actions fail closed',()=>{
  for(const suffix of ['','unknown','silver oil','silver or oil','gold and XAU/USD','silver then apply',
    'silver, oil, gold, EURUSD and GBPUSD','silver without opening oil then apply','silver without opening gold and XAU',
    'silver without opening oil??','silver without opening unknown'])
    assert.equal(requiredMarketsIntent(base+' including '+suffix),null);
  for(const input of [null,{},base,'including oil',base+'. including silver'])assert.equal(requiredMarketsIntent(input),null);
});
