import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[
 {t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'},{t:'macd',name:'MACD 12/26/9'},
 {t:'bb',name:'Bollinger Bands 20/2'},{t:'vwap',name:'VWAP day'},
 {t:'vprof',name:'Volume profile 60 rows, 70% value area'},
 {t:'ichi',name:'Ichimoku 9/26/52'},{t:'stoch',name:'Stochastic 14/3'}
];
const parse=(text,list=choices)=>tasks.chartNativeGroup(text,list);
const edit=(index,obj)=>({index,inputs:Object.entries(obj).map(([field,value])=>({field,value}))});

test('named edits preserve request order and support repeated verbs or shorthand',()=>{
 for(const q of ['set EMA to 30 and RSI to 21','adjust EMA length to 30, then change RSI to 21',
  'Saturn, could you please set E M A to thirty and then set R S I to twenty-one?',
  'change the first one to 30, the second one to 21','set EMA to 30 then adjust the length to 21 on RSI']){
  assert.deepEqual(parse(q),[edit(0,{length:30}),edit(1,{length:21})],q);
 }
 assert.deepEqual(parse('set RSI to 12 and EMA to one hundred and five'),
  [edit(1,{length:12}),edit(0,{length:105})]);
 assert.deepEqual(parse('set EMA to one hundred and RSI to 12'),
  [edit(0,{length:100}),edit(1,{length:12})]);
});

test('continuations change only the current named study and preserve units',()=>{
 assert.deepEqual(parse('set MACD fast to 8 and slow to 21 then set Bollinger Bands width to 2.5'),
   [edit(2,{fast:8,slow:21}),edit(3,{width:2.5})]);
 assert.deepEqual(parse('set MACD signal to 5 and Bollinger Bands width to 2'),
   [edit(2,{signal:5}),edit(3,{width:2})]);
 assert.deepEqual(parse('set Ichimoku conversion to 7, base to 22 and span B to 44 then Stochastic smoothing to 4'),
   [edit(6,{conversion:7,base:22,'span b':44}),edit(7,{smoothing:4})]);
 assert.deepEqual(parse('set VWAP to weekly and multiplier to 0.5, volume profile rows to 90 and value area to 80%'),
   [edit(4,{anchor:1,multiplier:0.5}),edit(5,{rows:90,'value area':80})]);
});

test('all eight slots can be edited together and duplicate titles require explicit targeting',()=>{
 const q='set EMA to 30, RSI to 12, MACD signal to 6, BB width to 3, VWAP to weekly, volume profile rows to 90, Ichimoku base to 24, Stochastic smoothing to 4';
 assert.deepEqual(parse(q).map(x=>x.index),[0,1,2,3,4,5,6,7]);
 const copies=[choices[0],{t:'ema',name:'EMA 50'},choices[1]];
 assert.equal(parse('set EMA to 12 and RSI to 18',copies),null);
 assert.deepEqual(parse('set EMA 50 to 18 and EMA 20 to 12',copies),
   [edit(1,{length:18}),edit(0,{length:12})]);
 assert.equal(parse(q,[...choices,copies[1]]),null);
});

test('never return partial, conflicting or mixed trading edits',()=>{
 for(const q of ['set EMA to 30','set MACD fast to 8 and slow to 20','set EMA to 12 and EMA to 14',
  'set RSI to 21 then change EMA to 30 and set the first one to 9',
  'set EMA to 12 and RSI to 30 then sell Gold','set EMA to 12, buy 2, RSI to 30',
  'set EMA to 12 and RSI to 30 and cancel my order','set EMA to 12 and RSI to 30 if Gold rises',
  'set EMA to 30 and RSI to 501','set EMA to 30 then RSI to 21 then slow to 8',
  'set EMA to 30, RSI to 12,','set EMA to 30 and RSI to 12?','set EMA to 30 and RSI to 12\n',
  'set EMA to 12, RSI to 30 and draw a box','set EMA to 30 and RSI to 12 and unknown to 14',
  'set MACD fast to 8 and fast to 7 then RSI to 20','EMA to 13 and RSI to 21']){
  assert.equal(parse(q),null,q);
 }
});
