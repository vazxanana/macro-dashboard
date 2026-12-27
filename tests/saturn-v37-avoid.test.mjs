import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {avoidMarketsIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const base='match at least three durations across three due goals';
const expected={mode:'solveDue',minGoals:3,minPeriods:3,limit:null};
test('Market exclusions resolve exact aliases and preserve order',()=>{
  assert.deepEqual(avoidMarketsIntent(base+' without opening silver and oil'),{...expected,excluded:['xag','wtico']});
  assert.deepEqual(avoidMarketsIntent(base+' without opening XAU/USD, silver, oil, and EURUSD!'),
    {...expected,excluded:['xau','xag','wtico','eurusd']});
});
test('Market exclusions retain fixed and maximum free space requests',()=>{
  assert.deepEqual(avoidMarketsIntent(base+' with up to five additions leaving two slots free without opening gold'),
    {...expected,limit:5,reserve:2,excluded:['xau']});
  assert.deepEqual(avoidMarketsIntent(base+' leaving as many slots free as possible without opening silver'),
    {...expected,maximizeReserve:true,excluded:['xag']});
});
test('Invalid or ambiguous exclusions and extra commands are rejected',()=>{
  for(const suffix of ['','unknown','silver oil','silver or oil','silver and XAG','silver and open gold',
    'silver then apply','silver,,oil','silver, oil, gold, EURUSD and GBPUSD','silver 1h'])
    assert.equal(avoidMarketsIntent(base+' without opening '+suffix),null);
  for(const input of [null,{},'without opening silver',base+'. without opening oil',base+' with up to 9 additions without opening gold'])
    assert.equal(avoidMarketsIntent(input),null);
});
