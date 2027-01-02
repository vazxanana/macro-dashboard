import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[
 {name:'MACD 12/26/9',t:'macd',fields:['fast','slow','signal']},
 {name:'Bollinger Bands 20/2',t:'bb'},
 {name:'SuperTrend 10/3',t:'st'},
 {name:'Keltner Channel 20/2',t:'kc'},
 {name:'PPO 12/26/9',t:'ppo'},
 {name:'Chaikin Oscillator 3/10',t:'cho'},
 {name:'BBW 20/2',t:'bbw'},
 {name:'BBP 20/2',t:'bbp'}
];
const parse=q=>tasks.chartNativeTarget(q,choices);
const values=fields=>Object.entries(fields).map(([field,value])=>({field,value}));

test('specific studies accept one or several fields in the requested order',()=>{
 for(const [q,index,fields] of [
  ['set MACD fast to 8 and slow to 21',0,{fast:8,slow:21}],
  ['Saturn, could you please set M A C D fast length to eight, slow to twenty-one, and signal period to five?',0,{fast:8,slow:21,signal:5}],
  ['change signal to 5 on MACD',0,{signal:5}],
  ['adjust the second indicator width to two point five',1,{width:2.5}],
  ['set Bollinger Bands length to 18 and multiplier to 2.3',1,{length:18,width:2.3}],
  ['set Super Trend ATR length to 15 and multiplier to 4.5',2,{length:15,multiplier:4.5}],
  ['set Keltner width to 2.5',3,{multiplier:2.5}],
  ['change Keltner Channel multiplier to 3',3,{multiplier:3}],
  ['set P P O signal line to 5',4,{signal:5}],
  ['set CHO slow to 21',5,{slow:21}],
  ['adjust BBW width to 1',6,{width:1}],
  ['set BBP standard deviations to 10',7,{width:10}]
 ])assert.deepEqual(parse(q),{index,inputs:values(fields)},q);
});

test('unnamed settings are independent of study selection and value corrections',()=>{
 assert.deepEqual(tasks.chartNativeFollowup('set the signal to 5'),values({signal:5}));
 assert.deepEqual(tasks.chartNativeFollowup('change its fast period to 10 and slow length to 25'),values({fast:10,slow:25}));
 assert.deepEqual(tasks.chartSavedCorrection('make that 6'),{value:6});
 assert.equal(tasks.chartNativeFollowup('make that 6'),null);
 assert.equal(parse('set the signal to 5'),null);
});

test('ambiguity, incompatible settings, partial commands and trading actions never apply',()=>{
 for(const q of ['set MACD to 9','set MACD slow to 7 and slow length to 9','set BB width to 1.23',
  'set BB width to .9','set Supertrend multiplier to 11','set CHO signal to 4','set MACD fast to 1',
  'set MACD slow to 501','set MACD fast to 2.5','set MACD signal to off','set MACD fast to 8 and slow',
  'set BB width to 2 and multiplier to 3','set MACD fast to 8 and PPO slow to 21',
  'set MACD slow to 21 then sell','set MACD fast to 8 and cancel orders','set MACD signal to 5 on chart 2',
  'set MACD fast to 8 if gold rises','set MACD fast to 8?','set MACD fast to 8\n'])
   assert.equal(parse(q),null,q);
 const duplicates=[choices[0],{t:'macd',name:'MACD 8/21/5'}];
 assert.equal(tasks.chartNativeTarget('set MACD signal to 6',duplicates),null);
 assert.deepEqual(tasks.chartNativeTarget('set MACD 8/21/5 signal to 6',duplicates),{index:1,inputs:values({signal:6})});
});
