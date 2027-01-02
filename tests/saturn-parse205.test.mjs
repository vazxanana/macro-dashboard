import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const choices=[
 {t:'wma',name:'WMA 30'}, {t:'ema',name:'EMA 20'}, {t:'rsi',name:'RSI 14'},
 {t:'macd',name:'MACD 12/26/9'}, {t:'bb',name:'Bollinger Bands 20/2'},
 {t:'vwap',name:'VWAP day'}, {t:'obv',name:'OBV'}, {t:'atr',name:'ATR 14'}
];
const parse=(q,list=choices)=>tasks.chartStudyVisibility(q,list);
const hide=index=>({index,action:'hide'}),show=index=>({index,action:'show'}),remove=index=>({index,action:'remove'});

test('named chart visibility changes inherit the last verb and retain request order',()=>{
 for(const [q,expected] of [
  ['hide EMA and RSI',[hide(1),hide(2)]],
  ['show RSI and remove EMA',[show(2),remove(1)]],
  ['show WMA and hide RSI',[show(0),hide(2)]],
  ['hide EMA 20',[hide(1)]],
  ['show RSI, EMA and then hide WMA and MACD',[show(2),show(1),hide(0),hide(3)]],
  ['remove OBV, then unhide VWAP day',[remove(6),show(5)]],
  ['hide WMA, EMA, RSI, MACD, Bollinger Bands, VWAP, OBV and ATR',choices.map((_,i)=>hide(i))]
 ])assert.deepEqual(parse(q),expected,q);
});

test('spoken chart names and explicit copies use the same target as a settings edit',()=>{
 const copies=choices.slice(0,6).concat({t:'ema',name:'EMA 50'},{t:'sma',name:'SMA 120'});
 for(const [q,expected] of [
  ['Saturn, could you please hide E M A twenty and show R S I?', [hide(1),show(2)]],
  ['remove the exponential moving average 50 then hide EMA 20',[remove(6),hide(1)]],
  ['hide M A C D and show the relative strength index',[hide(3),show(2)]],
  ['hide SMA one hundred and twenty and show EMA fifty',[hide(7),show(6)]],
  ['hide Bollinger Bands 20/2 then show MACD 12/26/9',[hide(4),show(3)]]
 ])assert.deepEqual(parse(q,copies),expected,q);
 for(const q of ['hide EMA','show EMA 21','hide RSI and remove EMA','show EMA 20 and EMA','hide EMA 50 and show EMA fifty'])
  assert.equal(parse(q,copies),null,q);
});

test('an unsafe, unbound or incomplete clause rejects the entire visibility group',()=>{
 for(const q of [
  'hide all','remove everything','hide the first one','show it','remove both','hide 1','hide number 2',
  'hide length of EMA','show RSI settings','hide EMA?','hide EMA and','hide EMA,','hide EMA,, RSI',
  'hide EMA and remove','hide EMA and show EMA','remove EMA and change RSI to 12','show EMA and draw Fibonacci',
  'hide EMA then sell 1','show RSI then close all trades','hide EMA and cancel orders','hide EMA if gold falls',
  'show RSI and hide EMA on panel 2','hide EMA or RSI','remove EMA and VWAP then buy','hide EMA\n',
  'hide EMA and show unknown','remove EMA and unhide it','hide EMA and set RSI to 21',null,{},0
 ])assert.equal(parse(q),null,String(q));
 for(const list of [[],null,choices.concat(choices[0]),[null],[{name:'EMA',t:'custom'}],[choices[1],choices[1]]])
  assert.equal(parse('hide EMA',list),null);
});
