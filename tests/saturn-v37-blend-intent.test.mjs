import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {blendIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Blended indicators retain ordered inputs, percentages and longest lookback',()=>{
  for(const q of ['create an indicator blending 60% ema 10 and 40% sma 20','blend 60 percent ema 10 and 40 percent sma 20'])
    assert.deepEqual(blendIntent(q),{do:'chartDrawing',kind:'blend',count:20,parts:[
      {type:'ema',period:10,weight:60},{type:'sma',period:20,weight:40}]});
  assert.deepEqual(blendIntent('blend 1% sma 300 and 99% ema 2'),{do:'chartDrawing',kind:'blend',count:300,parts:[
    {type:'sma',period:300,weight:1},{type:'ema',period:2,weight:99}]});
  assert.ok(blendIntent('blend 50% sma 10 and 50% sma 20'));
  assert.ok(blendIntent('blend 50% sma 10 and 50% ema 10'));
});
test('Blends reject invalid inputs, duplicate averages and chained instructions',()=>{
  for(const q of [null,{},'blend 50% ema 10 and 50% ema 10','blend 0% ema 10 and 100% sma 20',
    'blend 40% ema 10 and 59% sma 20','blend 60% ema 10 and 41% sma 20','blend 60.5% ema 10 and 39.5% sma 20',
    'blend 60% ema 1 and 40% sma 20','blend 60% ema 10 and 40% sma 301','blend 60% wma 10 and 40% sma 20',
    'blend 60% ema 10 and 40% sma 20 and approve drawing'])assert.equal(blendIntent(q),null);
});
