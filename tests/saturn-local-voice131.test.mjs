import {test} from 'node:test';
import assert from 'node:assert/strict';
import V from '../assets/saturn-voice.js';

test('spoken study codes work on the chosen numbered preview step',()=>{
  for(const [request,want] of [
    ['Saturn, can you replace the second step with ee em ay twenty-one please?',null],
    ['Saturn, can you replace the second step with ee em ay twenty-one please.','replace step 2 with EMA 21'],
    ['replace step number three with are ess eye fourteen','replace step 3 with RSI 14'],
    ['replace step six with haitch em ay thirty-four','replace step 6 with HMA 34'],
    ['change step 4 to a fifty-period simple moving average','replace step 4 with SMA 50'],
    ['replace the first step with weighted moving average one hundred and twenty five','replace step 1 with WMA 125'],
    ['replace step sixteen with relative strength index period twenty','replace step 16 with RSI 20']
  ])assert.equal(V.fix(request),want??request,request);
});
test('interval edits stay attached to the intended preview step',()=>{
  for(const [q,r] of [
    ['change step one to aitch four','change step 1 to 4h'],
    ['change the fourth step to haitch twelve','change step 4 to 12h'],
    ['change step number three to em fifteen','change step 3 to 15m'],
    ['change the third step to the thirty-minute timeframe','change step 3 to 30m']
  ])assert.equal(V.fix(q),r,q);
});
test('ambiguous periods, unrelated speech and sensitive actions stay untouched',()=>{
  for(const q of [
    'replace step one with ema twenty twenty','replace step one with ema one hundred and',
    'replace step two with ema two hundred 20','replace step three with rsi two hundred and one',
    'replace step two with ema one thousand one','replace step for with ema fifteen',
    'change step three to aitch for','change step one to em fourteen','replace step zero with EMA thirty',
    'replace step one with ema fifteen or fifty','remove step one and replace step two with ema twenty',
    'replace step one with ema twenty and approve','change step four to aitch one and buy',
    "don't replace step two with EMA thirty",'change step two to aitch four?',
    'remember to replace step one with ema twenty','I heard replace step two with are ess eye fourteen'
  ])assert.equal(V.fix(q),q,q);
});
