import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[{name:'EMA 20',t:'ema'},{name:'RSI 14',t:'rsi'},{name:'Bollinger Bands 20/2',t:'bb'}];
const parse=tasks.chartNativeTarget;
const edit=(index,value)=>({index,inputs:[{field:'length',value}]});

test('direct native edits distinguish the existing title and the new length',()=>{
 for(const [q,index,value] of [
  ['change EMA 20 to 30',0,30],['set RSI to 21',1,21],['change the length to 10 on RSI',1,10],
  ['make the second one 12',1,12],['make the second one twelve',1,12],
  ['set the second indicator length to 24',1,24],['change the period of RSI to 20',1,20],
  ['make EMA 20 forty',0,40],['set the Bollinger Bands length to 16',2,16],
  ['change BB to 25',2,25],['change EMA twenty to thirty',0,30],
  ['Saturn, could you please change E M A to fifty?',0,50],
  ['adjust the relative strength index period to twenty-one',1,21],
  ['set exponential moving average to two hundred and five',0,205]
 ])assert.deepEqual(parse(q,choices),edit(index,value),q);
});

test('a choice is accepted only while waiting for a reply',()=>{
 for(const [q,i] of [['RSI',1],['R S I',1],['EMA 20',0],['the second one',1],['number two',1],
  ['second',1],['indicator 3',2],['Bollinger Bands 20/2',2],['2',1]]){
  assert.equal(parse(q,choices),null,q);
  assert.deepEqual(parse(q,choices,true),{index:i,inputs:null},q);
 }
});

test('multiple copies require a unique current length or explicit position',()=>{
 const list=choices.concat({name:'EMA 50',t:'ema'});
 assert.equal(parse('set EMA to 12',list),null);
 assert.equal(parse('EMA',list,true),null);
 assert.deepEqual(parse('set EMA 50 to 12',list),edit(3,12));
 assert.deepEqual(parse('make the fourth one 30',list),edit(3,30));
 assert.deepEqual(parse('EMA twenty',list,true),{index:0,inputs:null});
 assert.equal(parse('change EMA 25 to 7',list),null);
 assert.equal(parse('change EMA 20 to 25',list.concat(choices[0])),null);
});

test('no edits for an unrelated request, malformed number, trade or panel',()=>{
 for(const text of ['change EMA to 21 then buy','set RSI to 14 or 20','set RSI to 0','set EMA to 501',
  'set RSI to 1.5','set RSI to -2','set EMA 12 to 20','make the second one twelve and buy','add EMA 30',
  'change the length to 10 on chart 2','make the second chart 12','set RSI to 14 on Gold',
  'change RSI to 20 if Gold rises','adjust EMA to 10 then draw Fibonacci','EMA and RSI','order 2','1 and 2',
  'trade 2','make that 20','change the length to 20','set length to 14 on the fourth one',
  'change the first one to 10?','set RSI to 30\n','set RSI to 12 and EMA to 20'])
   assert.equal(parse(text,choices,true),null,text);
 for(const list of [[],null,[{}],Array(9).fill(choices[0]),[{t:'ema',name:null}]])
  assert.equal(parse('set EMA to 21',list),null);
});

test('plain desktop EMA, SMA and RSI additions are opt-in, action-only and complete',()=>{
 for(const q of ['add EMA 20','apply SMA 10','add EMA 20 and RSI 14']){
  assert.equal(tasks.chartBatchIntent(q),null);
  assert.equal(tasks.chartBatchIntent(q,{nativeEdits:1}),null);
  assert.ok(tasks.chartBatchIntent(q,{nativeEdits:true}));
 }
 assert.deepEqual(tasks.chartBatchIntent('add EMA 20 and RSI 14',{nativeEdits:true}),
  {market:null,frame:null,steps:[{indicators:[{t:'ema',n:20},{t:'rsi',n:14}]}]});
 for(const q of ['show EMA 20','RSI 14','draw RSI 14','add EMA 20 and buy','add RSI 14 then cancel orders','add EMA 20 and EMA 20'])
  assert.equal(tasks.chartBatchIntent(q,{nativeEdits:true}),null,q);
});
