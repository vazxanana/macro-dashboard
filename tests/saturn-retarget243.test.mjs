import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const command='add EMA 50 then draw a blue Fibonacci over the last 40 candles';
const steps=[{indicators:[{t:'ema',n:50}]},{drawing:'draw blue fibonacci over the last 40 candles'}];
const retarget=(q,saved=command)=>tasks.retargetChartRoutine(q,saved,'4h');

test('typed and spoken interval prefixes retain ordered indicator and drawing steps',()=>{
 for(const prefix of ['go H4','go H four']){
  const q=prefix+' and '+command;
  assert.deepEqual(tasks.chartBatchIntent(q),{market:null,frame:'4h',steps},q);
 }
});

test('follow-up market changes inherit the timeframe unless a replacement is explicit',()=>{
 for(const [q,market,frame] of [
  ['same on Gold','xau','4h'],['now H1',null,'1h'],['do the same on Gold 15m','xau','15m'],
  ['now bitcoin','btc','4h'],['same on GBP/USD H four','gbpusd','4h']
 ])assert.deepEqual(retarget(q),{market,frame,steps},q);
});

test('bare instruments, questions, trading actions and mixed targets do not replay routines',()=>{
 for(const q of ['gold','how is gold doing?','same on Gold?','do not do the same on Gold',
  'same on Gold and Nasdaq','now H1 then buy gold','now bitcoin and cancel orders',
  'do the same on Gold 15m then close all positions','same on an unknown market'])
  assert.equal(retarget(q),null,q);
});

test('only complete current-chart commands can be replayed on a new destination',()=>{
 for(const saved of ['',null,'open Gold 1h and draw a box','add my saved script Alpha','remove all drawings',
  'buy gold','add EMA 50 then sell NQ','draw a blue box then nonsense'])
  assert.equal(retarget('same on Gold',saved),null,String(saved));
});

test('spoken timeframe scope survives a misheard drawing in a mixed setup',()=>{
 const q='go H four and add E M A fifty then draw a blue fib a nachi over forty bars';
 assert.deepEqual(tasks.chartBatchIntent(tasks.spokenChartRequest(q,true)),{market:null,frame:'4h',steps});
 assert.equal(tasks.spokenChartRequest(q,false),q);
 for(const extra of [' then sell',' then clear the chart','?']){
  assert.equal(tasks.spokenChartRequest(q+extra,true),q+extra);
 }
});
