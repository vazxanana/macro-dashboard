import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const command='add EMA 50 then draw a blue Fibonacci over the last 40 candles';
const redirect=(q,saved=command)=>tasks.retargetChartRoutine(q,saved,'4h');
const plan=(market,frame,colour,count)=>({market,frame,steps:[
 {indicators:[{t:'ema',n:50}]},
 {drawing:'draw '+colour+' fibonacci over the last '+count+' candles'}
]});

test('change only the drawing window or colour and keep EMA 50 intact',()=>{
 assert.deepEqual(redirect('same on Gold, but use 60 candles'),plan('xau','4h','blue',60));
 assert.deepEqual(redirect('now H1 but make it orange'),plan(null,'1h','orange',40));
 assert.deepEqual(redirect('same on Gold'),plan('xau','4h','blue',40));
});

test('spoken and numeric lookbacks combine with colour changes in either order',()=>{
 assert.deepEqual(redirect('same on Gold but make it green and use eighty bars'),plan('xau','4h','green',80));
 assert.deepEqual(redirect('same on bitcoin but use 30 candles and make it red'),plan('btc','4h','red',30));
});

test('invalid counts, incomplete changes and trading instructions cannot trigger partial replay',()=>{
 for(const suffix of ['use 0 candles','use 301 bars','make it green and use 0 candles','use 40',
  'use 30 candles and','make it','make it red and use','make it red and buy gold',
  'use 30 candles then cancel orders','make it orange and close all positions'])
  assert.equal(redirect('same on Gold but '+suffix),null,suffix);
});

test('a change with two possible drawing targets requires clarification',()=>{
 const saved=command+' then draw a box over the last 30 candles';
 assert.equal(tasks.chartRoutineIntent(saved).steps.length,3);
 for(const q of ['same on Gold but make it green','now H1 but use 60 candles',
  'same on bitcoin but use 30 candles and make it red'])
  assert.equal(redirect(q,saved),null,q);
});

test('explicit subjects and later switches carry the verified revision only',()=>{
 const initial='add EMA 50 and RSI 14 then draw an orange box then draw a blue Fibonacci over 40 bars';
 const changed=tasks.routineRedirect('same on Gold but use 60 candles for the box',initial,'4h');
 assert.deepEqual(changed.intent.steps,[{indicators:[{t:'ema',n:50},{t:'rsi',n:14}]},
 {drawing:'draw an orange box over the last 60 candles'},{drawing:'draw blue fibonacci over the last 40 candles'}]);
 const next=tasks.routineRedirect('now H1 but make the Fibonacci green',changed.command,'4h');
 assert.equal(next.intent.steps[1].drawing,changed.intent.steps[1].drawing);
 assert.equal(next.intent.steps[2].drawing,'draw green fibonacci over the last 40 candles');
 assert.deepEqual(tasks.chartRoutineIntent(next.command).steps,next.intent.steps);
});
