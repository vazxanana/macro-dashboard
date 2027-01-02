import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[{t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'},{t:'wma',name:'WMA 30'}];
const parse=(text,list=choices)=>tasks.chartAddStudyChanges(text,list);
const add=study=>({action:'add',study});
const sma=add({t:'sma',n:50}),ema=add({t:'ema',n:100}),macd={t:'macd',f:12,s:26,g:9};
const hide={index:1,action:'hide'},edit={index:1,action:'edit',inputs:[{field:'length',value:21}]};

test('mixed additions preserve clause and named study order including spoken forms',()=>{
 for(const [q,expected] of [
  ['add SMA 50 and hide RSI',[sma,hide]],
  ['remove WMA and add EMA 100 then change RSI to 21',[{index:2,action:'remove'},ema,edit]],
  ['add SMA 50 and EMA 100 then replace RSI with MACD',[sma,ema,{index:1,action:'replace',study:macd}]],
  ['hide RSI, apply MACD 12, 26, 9 then add SMA 50',[hide,add(macd),sma]],
  ['set RSI to 21 then plot SMA 50',[edit,sma]],
  ['Saturn, could you please put simple moving average fifty and hide R S I?',[sma,hide]],
  ['add SMA 50 plus add EMA 100 and show WMA',[sma,ema,{index:2,action:'show'}]]
 ])assert.deepEqual(parse(q),expected,q);
});
test('an ambiguous copy needs an explicit name or a narrowed picker',()=>{
 const c=choices.concat({t:'ema',name:'EMA 200'});
 assert.equal(parse('add SMA 50 and hide EMA',c),null);
 assert.deepEqual(parse('add SMA 50 and hide EMA 200',c),[sma,{index:3,action:'hide'}]);
 assert.deepEqual(parse('add SMA 50 and hide EMA',[c[3]]),[sma,{index:0,action:'hide'}]);
});
test('pure additions and drawing plans remain with the original chart parser',()=>{
 for(const q of ['add SMA 50','add SMA 50 and EMA 100','add SMA 50 and draw Fibonacci']){
  assert.equal(parse(q),null,q);
  assert.ok(tasks.chartBatchIntent(q,{nativeEdits:true}),q);
 }
});
test('mixed additions require distinct, complete native requests and reject unrelated actions',()=>{
 for(const q of ['hide EMA','hide EMA and change RSI to 21','replace EMA with SMA 50','hide RSI and add unknown',
  'add EMA 100 then hide RSI then buy gold','add SMA 50 and hide RSI then cancel orders','add saved indicator Test and hide RSI',
  'add SMA 50 then remove RSI and show RSI','add SMA 50 then add SMA 50 and hide RSI','hide RSI and add SMA 50 then draw Fibonacci',
  'add SMA 50 and hide RSI if gold rises','add SMA 50 and hide RSI on chart 2','add SMA 50 and hide RSI?',
  'add SMA 50 and hide the second one','add SMA 50 and hide RSI then','add SMA 50 and hide RSI and remove unknown',
  'add EMA 501 then hide RSI','add MACD 26 12 9 and hide RSI','add SMA 50 then hide RSI and set RSI to 10'])
  assert.equal(parse(q),null,q);
 const q='add SMA 10, SMA 20, SMA 30, SMA 40, SMA 50, SMA 60, SMA 70';
 assert.equal(parse(q+' and hide RSI')?.length,8);
 assert.equal(parse(q+', SMA 80 and hide RSI'),null);
});
