import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import C from '../assets/cp-core.js';
const parse=tasks.chartStudyIntent;
test('indicator collection, settings, reordering and defaults use one named target',()=>{
  for(const [q,expected] of [
    ['list my chart indicators',{action:'list'}],['list my indicators',{action:'list'}],
    ['show my favourite indicators',{action:'favourites'}],['list my favorite indicators',{action:'favourites'}],
    ['undo indicator changes',{action:'undo'}],['undo indicator change',{action:'undo'}],
    ['inspect RSI',{action:'inspect',t:'rsi'}],['show EMA (20) settings',{action:'inspect',t:'ema',period:20}],
    ['open EMA 20 settings',{action:'settings',t:'ema',period:20}],['open settings for RSI',{action:'settings',t:'rsi'}],
    ['move RSI up',{action:'up',t:'rsi'}],['move EMA 50 down',{action:'down',t:'ema',period:50}],
    ['hide RSI',{action:'hide',t:'rsi'}],['show hidden RSI',{action:'show',t:'rsi'}],['unhide EMA 20',{action:'show',t:'ema',period:20}],
    ['favourite Bollinger Bands',{action:'favourite',t:'bb'}],['unfavorite exponential moving average',{action:'unfavourite',t:'ema'}],
    ['save RSI as my default',{action:'saveDefault',t:'rsi'}],['apply my EMA 20 default',{action:'applyDefault',t:'ema',period:20}],
    ['forget my RSI default',{action:'forgetDefault',t:'rsi'}],['reset RSI settings',{action:'reset',t:'rsi'}]
  ])assert.deepEqual(parse(q),expected,q);
  for(const [t,d] of Object.entries(C.IND))if(!d.mine)assert.deepEqual(parse('inspect '+d.name),{action:'inspect',t},t);
});
test('combine style edits without silently losing a field or targeting another study',()=>{
  for(const [q,patch] of [
    ['make EMA 20 blue and dashed',{c:'#0000ff',ls:'dash'}],
    ['set EMA 20 line width to 2',{w:2}],
    ['set EMA 20 source to hlc3',{src:'hlc3'}],
    ['Hey Saturn, please make EMA 20 #A1B and dotted.',{c:'#aa11bb',ls:'dot'}],
    ['set EMA 20 length to 34, line width to 3px and colour to dark green',{p:{n:34},w:3,c:'#006400'}],
    ['change EMA 20 line style to solid and source to close',{ls:'solid',src:'close'}]
  ])assert.deepEqual(parse(q),{action:'edit',t:'ema',period:20,patch},q);
});
test('native input and oscillator edits respect parameter keys, bounds and level counts',()=>{
  for(const [q,t,patch] of [
    ['change RSI length to 21','rsi',{p:{n:21}}],
    ['set RSI levels to 25 and 75','rsi',{lvs:[25,75]}],
    ['set CCI levels to -120, 120','cci',{lvs:[-120,120]}],
    ['set MACD fast to 10','macd',{p:{f:10}}],
    ['set MACD fast to 10 and slow to 22 and signal to 8','macd',{p:{f:10,s:22,g:8}}],
    ['set Bollinger Bands width to 2.5','bb',{p:{k:2.5}}],
    ['change MACD level to 0','macd',{lvs:[0]}]
  ])assert.deepEqual(parse(q),{action:'edit',t,patch},q);
});
test('leave add, analysis, drawings, incomplete and mixed requests with other readers',()=>{
  for(const q of [undefined,{},'show RSI','show RSI settings','show indicators','show my indicators','show the indicators','add RSI 14','draw EMA 20','buy RSI','draw trade idea then plot fibonacci',
    'what is RSI','make RSI blue?','never hide RSI','hide RSI if it drops','hide RSI then buy','inspect custom','inspect __proto__',
    'set MACD 12 fast to 10','set RSI levels to 70 and 30','set RSI level to 30','set RSI length to 20.1',
    'make EMA 20 blue and red','make EMA 20 blue and buy','set EMA 20 line width to 4','make EMA 20 #xyz',
    'set RSI length to 0','change RSI length to 20 and length to 12','set ATR source to close','set EMA source to bad',
    'move RSI up and trade','save RSI as default and buy','open MACD settings then hide RSI','open RSI\nsettings'])
    assert.equal(parse(q),undefined,q);
});
