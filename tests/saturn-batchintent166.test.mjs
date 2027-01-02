import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartBatchIntent;
const levels={drawing:'draw key levels'},fib={drawing:'draw fibonacci'},zones={drawing:'mark supply and demand'};
const sr={drawing:'mark support and resistance'};
const ema={t:'ema',n:20},rsi={t:'rsi',n:14},sma={t:'sma',n:50};

test('Desk request sets the chart once then retains the full ordered action list',()=>{
 const expected={market:'xau',frame:'1h',steps:[{indicators:[ema,rsi]},levels,fib]};
 for(const q of [
  'open charts on gold, set timeframe to 1h, add EMA 20 and RSI 14, draw key levels then plot Fibonacci',
  'Open Gold H1, add EMA 20, RSI 14, draw the key levels and then draw a fib.',
  'Saturn, can you open the one hour Gold chart and add E M A twenty and R S I fourteen then mark key levels and plot Fibonacci?',
  'pull up XAU/USD, switch to hourly, apply 20 EMA & 14 RSI, mark key levels, draw Fibonacci'
 ])assert.deepEqual(parse(q),expected,q);
});

test('conjunctions inside a single drawing never split into separate steps',()=>{
 assert.deepEqual(parse('open gold 4h and draw key levels and mark supply and demand'),
  {market:'xau',frame:'4h',steps:[levels,zones]});
 assert.deepEqual(parse('open NQ, change the interval to 15m, mark support and resistance, then draw supply and demand zones'),
  {market:'nq',frame:'15m',steps:[sr,zones]});
 assert.deepEqual(parse('switch to gold and add RSI 14'),{market:'xau',frame:null,steps:[{indicators:[rsi]}]});
 assert.deepEqual(parse('open Bitcoin daily then add EMA 20 plus apply SMA 50 then mark S/R'),
  {market:'btc',frame:'1d',steps:[{indicators:[ema]},{indicators:[sma]},sr]});
});

test('same-chart requests do not invent a target or reorder drawing and indicator commands',()=>{
 assert.deepEqual(parse('draw key levels then add EMA 20 then plot fibonacci'),
  {market:null,frame:null,steps:[levels,{indicators:[ema]},fib]});
 assert.deepEqual(parse('set the timeframe to four hours, draw key levels and mark support and resistance'),
  {market:null,frame:'4h',steps:[levels,sr]});
 assert.equal(parse('open charts on gold, and draw key levels'),null);
 assert.equal(parse('draw key levels'),null);
 assert.equal(parse('add RSI 14 and EMA 20'),null);
});

test('a rejected clause never produces a partial batch',()=>{
 for(const q of [
  'open gold and buy NQ then draw key levels','open gold and mark supply and demand then cancel my order',
  'open gold 1h and switch to Bitcoin then draw Fibonacci','open gold and silver then draw key levels and plot Fibonacci',
  'open chart on XYZ, add EMA 20, draw key levels','open gold 4h, set timeframe to 1h and draw key levels',
  'open gold then draw key levels then switch to 1h','open gold then set timeframe to 13m then plot Fibonacci',
  'open gold, set timeframe to 1h','mark supply then add EMA 20 and RSI 501 then draw key levels',
  'draw key levels then add RSI then draw Fibonacci','draw key levels then add SMA 0 and RSI 14',
  'draw key levels and add EMA 20 and add EMA 20','draw key levels and mark key levels',
  'open gold then mark supply then plot an unknown overlay','open gold and draw key levels, and execute a trade',
  'open gold, add EMA 20 then mark supply on silver','draw key levels then add EMA 20?',
  'open gold then add EMA 20\nthen draw key levels','open gold then add EMA 20, draw key levels and delete my drawings',
  'draw key levels then add EMA 20'.padEnd(181),null,undefined,{}
 ])assert.equal(parse(q),null,String(q));
});
