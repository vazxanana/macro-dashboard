import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[
 {t:'wma',name:'WMA 30'}, {t:'ema',name:'EMA 20'}, {t:'rsi',name:'RSI 14'},
 {t:'macd',name:'MACD 12/26/9'}, {t:'bb',name:'Bollinger Bands 20/2'},
 {t:'vwap',name:'VWAP day'}, {t:'obv',name:'OBV'}, {t:'atr',name:'ATR 14'}
];
const parse=(q,list=choices)=>tasks.chartMixedStudies(q,list);
const hide=index=>({index,action:'hide'}),show=index=>({index,action:'show'}),remove=index=>({index,action:'remove'});
const edit=(index,settings)=>({index,action:'edit',inputs:Object.entries(settings).map(([field,value])=>({field,value}))});

test('settings and visibility clauses keep the original chart indices and order',()=>{
 for(const [q,expected] of [
  ['change EMA to 30, hide RSI and remove WMA',[edit(1,{length:30}),hide(2),remove(0)]],
  ['show RSI and change EMA to 50',[show(2),edit(1,{length:50})]],
  ['remove WMA then set MACD fast to 8 and slow to 21 and hide RSI',[remove(0),edit(3,{fast:8,slow:21}),hide(2)]],
  ['hide RSI and WMA, change Bollinger Bands width to 2.5, then unhide EMA',[hide(2),hide(0),edit(4,{width:2.5}),show(1)]],
  ['show ATR and then set EMA to 50 and RSI to 21',[show(7),edit(1,{length:50}),edit(2,{length:21})]],
  ['Saturn, could you please hide E M A and set R S I to twenty-one?',[hide(1),edit(2,{length:21})]],
  ['set VWAP to weekly then hide OBV',[edit(5,{anchor:1}),hide(6)]],
  ['hide WMA, EMA, RSI, MACD and OBV then show VWAP and ATR then set BB width to 3',[hide(0),hide(1),hide(2),hide(3),hide(6),show(5),show(7),edit(4,{width:3})]]
 ])assert.deepEqual(parse(q),expected,q);
});

test('different copies require specific names, including across action types',()=>{
 const list=choices.slice(0,3).concat({t:'ema',name:'EMA 50'});
 assert.deepEqual(parse('hide EMA 20 then change EMA 50 to 60',list),[hide(1),edit(3,{length:60})]);
 for(const q of ['hide RSI and change EMA to 10','hide EMA and set WMA to 25','hide EMA 20 and set EMA twenty to 30'])
  assert.equal(parse(q,list),null,q);
});

test('mixed changes never return a partial result for unrelated or incomplete requests',()=>{
 for(const q of [
  'set RSI to 16','set EMA to 21 and RSI to 11','hide EMA and show RSI','hide EMA and change RSI',
  'hide EMA then adjust length to 21','show RSI and set the first one to 50','remove EMA then make that 24',
  'show RSI then set EMA to 50 and sell','remove WMA then set EMA to 30, cancel my orders',
  'show RSI and set EMA to 10 on panel 2','hide WMA and set EMA to 30 if Gold rises',
  'hide RSI and change EMA to 0','remove WMA and set EMA to 40 and draw Fibonacci',
  'hide EMA then set RSI to 11 or 21','set EMA to 33 and remove EMA','remove WMA and set EMA to 50 and WMA to 40',
  'show all and set EMA to 11','change EMA to 23 and hide unknown','hide EMA,, change RSI to 14',
  'show RSI and set EMA to 30?','hide WMA and change RSI to 18\n',null,{},1
 ])assert.equal(parse(q),null,String(q));
 for(const list of [null,[],choices.concat(choices[0]),[null,choices[2]],[{t:'custom',name:'EMA 20'},choices[2]]])
  assert.equal(parse('hide RSI and set EMA to 25',list),null);
});
