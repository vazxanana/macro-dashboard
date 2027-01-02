import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartSavedFollowup;
const length=value=>({field:'length',value});
test('explicit follow-up settings preserve numbers and booleans',()=>{
 assert.deepEqual(parse('change the length to 20'),[length(20)]);
 assert.deepEqual(parse('set its length to 12'),[length(12)]);
 assert.deepEqual(parse('change its input enabled to off'),[{field:'enabled',value:false}]);
 assert.deepEqual(parse('set input “MA Length” to 9'),[{field:'ma length',value:9}]);
 assert.deepEqual(parse('change length to 20 and multiplier to 2.5'),[length(20),{field:'multiplier',value:2.5}]);
 assert.deepEqual(parse('set the length to 15, adjust its input Gate to true and set offset to -2'),
  [length(15),{field:'gate',value:true},{field:'offset',value:-2}]);
});
test('common spoken periods, decimals and polite dictation',()=>{
 assert.deepEqual(parse('Saturn, could you please set its length to twenty-one?'),[length(21)]);
 assert.deepEqual(parse('Hey Saturn, change the length to one hundred and five, please.'),[length(105)]);
 assert.deepEqual(parse('set length to two hundred and multiplier to two point zero five'),
  [length(200),{field:'multiplier',value:2.05}]);
 assert.deepEqual(parse('would you change offset to minus zero point five please?'),[{field:'offset',value:-.5}]);
});
test('reject chart, trade, duplicate, malformed and conditional requests without partial edits',()=>{
 for(const q of [null,{},'set volume to 15','change its size to 4','set timeframe to 1h','change EMA to 20',
  'set the chart width to 30','change the position to 2','set its input risk to 2','change its input stop loss to 9',
  'set its input "trade" to 1','add saved indicator London Lines with length 20','change length to 10 and EMA 20',
  'change length to 10 and draw Fibonacci','set length to 20 and buy 1','set length to 20 and close trades',
  'set length to 12 then cancel orders','change length to 0.5 unless BTC rises','change length to ten?',
  'change length to two point twenty','change length to NaN','set length to 1e999','change length to 12 and length to 50',
  'set length to 12 and input length to 12','change its input __proto__ to 1','set input constructor to 1',
  'set length to 10 and multiplier to 3 and offset to 2 and threshold to 1 and enabled to true and smoothing to 1 and lookback to 2',
  'set length to 12\n','set length to '+'1'.repeat(181)])assert.equal(parse(q),null,String(q));
});
