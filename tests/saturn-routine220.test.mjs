import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=q=>tasks.chartRoutineIntent(q);
const plan=(...steps)=>({market:null,frame:null,steps});
const box={drawing:'draw a blue box'},fib={drawing:'draw purple fibonacci'};
const ema={t:'ema',n:20},rsi={t:'rsi',n:14};

test('routines retain single drawing and built-in study commands on the current chart',()=>{
 assert.deepEqual(parse('draw a box'),plan({drawing:'draw a box'}));
 assert.deepEqual(parse('draw a blue box'),plan(box));
 assert.deepEqual(parse('add EMA 20'),plan({indicators:[ema]}));
 assert.deepEqual(parse('add RSI 14'),plan({indicators:[rsi]}));
});

test('mixed routines preserve study inputs, colours and drawing order',()=>{
 assert.deepEqual(parse('draw a blue box and a purple Fibonacci'),plan(box,fib));
 assert.deepEqual(parse('add EMA 20 and RSI 14 then draw purple Fibonacci then draw a blue box'),
  plan({indicators:[ema,rsi]},fib,box));
});

test('the eight-operation limit counts every indicator inside a grouped study step',()=>{
 const periods=[10,20,30,40,50,60,70];
 const query='add '+periods.map(n=>'EMA '+n).join(' and ')+' then draw a blue box';
 assert.deepEqual(parse(query),plan({indicators:periods.map(n=>({t:'ema',n}))},box));
 assert.equal(parse(query+' then draw purple Fibonacci'),null);
});

test('routines reject scripts, navigation, orders and destructive actions without keeping a partial plan',()=>{
 for(const q of [
  'add my saved script Alpha','add custom indicator Alpha then draw a box','draw a box then run my saved script',
  'open Gold 1h and draw a blue box and a purple Fibonacci','switch to NQ then add EMA 20',
  'draw a box then go to the second panel','add RSI 14 then switch to 5m',
  'draw a blue box and buy gold','sell 2 NQ then draw a box','add RSI 14 then cancel all orders',
  'close all positions then draw a box','clear drawings','remove the box then draw Fibonacci',
  'draw a box then remove the RSI','hide RSI then draw a blue box','undo drawing'
 ])assert.equal(parse(q),null,q);
});

test('negations and incomplete or unsupported clauses do not create routines',()=>{
 for(const q of ['','   ','do not draw a box','draw a box if price drops','draw a box and',
  'draw a box then','draw a blue box and a turquoise Fibonacci','add EMA 20 then nonsense',
  'add EMA 20 and RSI 14 then draw a box then email me','draw a box or draw Fibonacci'])
  assert.equal(parse(q),null,q);
});

test('two colours cannot disguise repeat requests for the same drawing',()=>{
 assert.equal(parse('draw a blue box then draw a red box'),null);
 assert.equal(parse('draw a purple Fibonacci and a green Fibonacci'),null);
});
