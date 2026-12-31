import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {explicitStudyMentions:mentions}=createRequire(import.meta.url)('../assets/pet-tasks.js');

test('Study mentions return only unique literal moving averages in source order',()=>{
  assert.deepEqual(mentions('Notes (EMA 2), ema 2; SMA   500 / wMa 20. HMA 20! RSI 14. EMA 2.'),[
    {t:'ema',n:2},{t:'sma',n:500},{t:'wma',n:20},{t:'hma',n:20}
  ]);
});
test('Study mentions reject partial numbers, ranges, percentages and units',()=>{
  for(const ending of ['1','0','501','5000','025','20.5','20,5','20%','20 %','20 percent','20 days','20-minutes',
    '20–40','20 to 40','20 - 40','20 through 40','20–EMA 40','20 / 50','20..50','20 bars','20h','20 pips'])
    assert.deepEqual(mentions('EMA '+ending),[],ending);
});
test('Study mentions reject embedded tokens and leave unrelated text out of the result',()=>{
  for(const token of ['xEMA 20','_sma 20','3EMA 20','éEMA 20','HMA 20_','EMA 20年','EMA 2e3','EMA20','EMA: 20','WMA\t20','EMA\n20','ſMA 20'])
    assert.deepEqual(mentions(token),[],token);
  assert.deepEqual(mentions('Private notes. EMA 20 minutes. Ignore this text. EMA 20.'),[{t:'ema',n:20}]);
});
test('Study mentions enforce both the input cap and the unique result cap',()=>{
  for(const bad of [null,{},'EMA 20'.padEnd(4001)])assert.deepEqual(mentions(bad),[]);
  assert.deepEqual(mentions('EMA 20'.padEnd(4000)),[{t:'ema',n:20}]);
  const many=Array.from({length:45},(_,i)=>'EMA '+(i+2)).join(', ');
  assert.deepEqual(mentions('EMA 2, '+many),Array.from({length:32},(_,i)=>({t:'ema',n:i+2})));
});
