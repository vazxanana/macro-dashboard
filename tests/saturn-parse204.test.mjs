import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[
 {name:'WMA 30',t:'wma'}, {name:'EMA 20',t:'ema'}, {name:'RSI 14',t:'rsi'},
 {name:'MACD 12/26/9',t:'macd'}, {name:'Bollinger Bands 20/2',t:'bb'}, {name:'VWAP day',t:'vwap'}
];
const parse=(q,list=choices)=>tasks.chartExistingEdit(q,list);
const inputs=values=>Object.entries(values).map(([field,value])=>({field,value}));
const edit=(index,values)=>({index,inputs:inputs(values)});

test('named changes use current chart indices with no previous conversation',()=>{
 for(const q of ['change WMA to 40','set WMA 30 to 40','adjust the length to 40 for WMA',
   'Saturn, could you please set W M A to forty?','make WMA thirty 40']){
  assert.deepEqual(parse(q),{edits:[edit(0,{length:40})]},q);
 }
 assert.deepEqual(parse('set EMA to 30 and RSI to 21'),{edits:[edit(1,{length:30}),edit(2,{length:21})]});
 assert.deepEqual(parse('set MACD fast to 8 and slow to 21 then set Bollinger Bands width to 2.5'),
   {edits:[edit(3,{fast:8,slow:21}),edit(4,{width:2.5})]});
 assert.deepEqual(parse('set VWAP to weekly'),{edits:[edit(5,{anchor:1})]});
});

test('two copies require a picker only for a complete single-study request',()=>{
 const copies=choices.concat({t:'ema',name:'EMA 50'},{t:'macd',name:'MACD 8/21/5'});
 assert.deepEqual(parse('set EMA to 30',copies),{visible:[1,6],inputs:inputs({length:30})});
 assert.deepEqual(parse('set MACD fast to 7 and slow to 22',copies),{visible:[3,7],inputs:inputs({fast:7,slow:22})});
 assert.deepEqual(parse('set EMA 20 to 30',copies),{edits:[edit(1,{length:30})]});
 assert.deepEqual(parse('set EMA 50 to 30 and MACD 8/21/5 signal to 6',copies),
   {edits:[edit(6,{length:30}),edit(7,{signal:6})]});
 for(const q of ['set EMA to 30 and RSI to 21','set EMA 25 to 30','set EMA to 30 then buy gold',
   'set EMA to 30 and EMA to 40','set MACD fast to 7 and change EMA to 50'])assert.equal(parse(q,copies),null,q);
});

test('new conversations never infer a target from ordinals or an unrelated instruction',()=>{
 for(const q of ['make that 20','set its length to 10','set the period to 20','change the signal to 5',
  'set 1 to 40','make two 40','set the second one to 30','set indicator number 2 to 33',
  'change the first one to 30 and RSI to 21','set EMA to 30 then change the second one to 21',
  'set EMA to 30 and 3 to 21','add EMA 30','set EMA to 30 and add RSI 14','set EMA to 30 then sell',
  'set EMA to 30 and cancel all orders','set EMA to 30 if price falls','set EMA to 30 on chart 2',
  'remove EMA 20','set VWAP to weekly and draw Fibonacci','set EMA to 501','set EMA to 30?'])
  assert.equal(parse(q),null,q);
 assert.deepEqual(tasks.chartNativeTarget('set the second one to 30',choices),edit(1,{length:30}));
});

test('reject stale or malformed study lists without inferring a partial match',()=>{
 for(const list of [[],null,{},[...choices,undefined],[...choices,choices[0]],Array(3),
  [...choices,{name:'EMA 50',t:'ema'}, {name:'EMA 80',t:'ema'}, {name:'EMA 90',t:'ema'}]])
  assert.equal(parse('set EMA to 30',list),null);
});
