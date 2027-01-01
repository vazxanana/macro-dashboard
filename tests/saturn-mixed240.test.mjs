import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const spoken=q=>tasks.spokenChartRequest(q,true);
const study='add E M A fifty';
const drawing='draw a blue fib a nachi over the last forty candles';
const ema={indicators:[{t:'ema',n:50}]};
const fib={drawing:'draw blue fibonacci over the last 40 candles'};

test('spoken study and drawing requests preserve order, colour, length and candle count',()=>{
 for(const [q,steps] of [[study+' then '+drawing,[ema,fib]],[drawing+' then '+study,[fib,ema]]]){
  const normalized=spoken(q);
  assert.deepEqual(tasks.chartBatchIntent(normalized),{market:null,frame:null,steps},normalized);
 }
});

test('spoken market, indicator and drawing resolve to one ordered navigation plan',()=>{
 const normalized=spoken('open charts on nas dak and add R S I fourteen then draw a trend lime');
 assert.deepEqual(tasks.chartBatchIntent(normalized),{
  market:'nas100',frame:null,steps:[{indicators:[{t:'rsi',n:14}]},{drawing:'draw a trend line'}]
 },normalized);
});

test('invalid periods, windows and unfinished clauses stay unchanged',()=>{
 for(const q of ['add E M A zero then '+drawing,'add R S I zero then draw a trend lime',
  'add E M A fifty or sixty then draw a fibo',study+' then draw a fibo over zero candles',
  study+' then',study+' then draw',drawing+' then add E M A fifty then',
  'open charts on nas dak and add R S I fourteen then draw a trend lime then'])
  assert.equal(spoken(q),q,q);
});

test('trading instructions, questions, negations and unsupported clauses never yield partial requests',()=>{
 for(const q of ['do not '+study+' then '+drawing,study+' then '+drawing+'?',
  study+' then draw a trend lime then buy gold','sell NQ then '+study+' then '+drawing,
  drawing+' then '+study+' and cancel orders','open charts on nas dak and add R S I fourteen then close positions',
  study+' then draw a trend lime then clear all drawings',study+' then '+drawing+' then send an email'])
  assert.equal(spoken(q),q,q);
});
