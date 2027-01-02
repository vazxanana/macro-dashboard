import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';

const query='same on Gold but make it orange and use sixty candles';
const command='add EMA 50 then draw a blue box over 30 bars then draw green Fibonacci over 40 bars';
const choose=(reply,saved=command)=>api.routineRedirect(query,saved,'4h',reply);
const expected=box=>({market:'xau',frame:'4h',steps:[
 {indicators:[{t:'ema',n:50}]},
 {drawing:box?'draw an orange box over the last 60 candles':'draw a blue box over the last 30 candles'},
 {drawing:box?'draw green fibonacci over the last 40 candles':'draw orange fibonacci over the last 60 candles'}
]});

test('a multi-drawing change first asks which drawing to update',()=>{
 const result=choose(null);
 assert.ok(!result.intent);
 assert.match(result.text,/box/i);
 assert.match(result.text,/fibonacci/i);
});

test('spoken names, colours and counts select only the intended drawing',()=>{
 for(const q of ['change only the Fibonacci','just the fib','the green one','the 40 candle one','the green Fibonacci'])
  assert.deepEqual(choose(q)?.intent,expected(false),q);
 assert.deepEqual(choose('the blue box')?.intent,expected(true));
});

test('spoken and numeric positions count only drawings and leave the preceding EMA unchanged',()=>{
 for(const q of ['the second one','number two','drawing 2'])
  assert.deepEqual(choose(q)?.intent,expected(false),q);
});

test('negated, unsafe and unmatched replies cannot trigger a routine',()=>{
 for(const q of ['not the green one',"don't change the Fibonacci",'the green one then buy gold',
  'the blue box and cancel orders','drawing 2 then clear the chart','the red one','the 80 candle one',
  'the green box','the blue Fibonacci','drawing 3','the second one?'])
  assert.ok(!choose(q)?.intent,q);
});

test('shared colours or candle counts require a more specific selection',()=>{
 for(const [q,saved] of [['the green one',command.replace('blue','green')],
  ['the 40 candle one',command.replace('30 bars','40 bars')]]){
  assert.equal(api.chartRoutineIntent(saved).steps.length,3);
  assert.ok(!choose(q,saved)?.intent,q);
 }
});
