import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.chartPanelsIntent,ema={t:'ema',n:20},rsi={t:'rsi',n:14},bb={t:'bb',n:20,k:2};
test('a single shared group and two market-specific drawings retain the entire request',()=>{
 const q='open Gold 1h and Bitcoin 4h side by side, add EMA 20 and RSI 14 on both then draw key levels on Gold and plot Fibonacci on Bitcoin';
 assert.deepEqual(parse(q),{
  panels:[{market:'xau',frame:'1h',drawings:['draw key levels']},{market:'btc',frame:'4h',drawings:['draw fibonacci']}],
  indicators:[ema,rsi],panelSteps:[{indicators:[ema,rsi]},{index:0,drawing:'draw key levels'},{index:1,drawing:'draw fibonacci'}]
 });
});
test('two timeframes on the same instrument share indicators while the second owns its box',()=>{
 const p=parse('open Gold 1h and 4h side by side, add EMA 20 on both and draw a box over 25 bars on panel 2');
 assert.deepEqual(p.panels.map(x=>x.market),['xau','xau']);
 assert.deepEqual(p.panelSteps,[{indicators:[ema]},{index:1,drawing:'draw a box over the last 25 candles'}]);
});
test('indicator-only comparisons support two to four markets and spoken periods',()=>{
 for(const q of ['compare Gold and Bitcoin with EMA 20 and RSI 14',
  'open Gold and Bitcoin side by side then apply E M A twenty and R S I fourteen',
  'compare Gold vs Bitcoin, add EMA 20, RSI 14 on both']){
  const p=parse(q);
  assert.deepEqual(p.indicators,[ema,rsi],q);
  assert.ok(p.panels.every(x=>x.drawings.length===0));
 }
 const p=parse('open Gold, Silver, BTC and ETH with Bollinger Bands 20 2');
 assert.equal(p.panels.length,4);assert.deepEqual(p.indicators,[bb]);
 assert.deepEqual(parse('open Gold, Silver and BTC, put A T R 14 on each chart').indicators,[{t:'atr',n:14}]);
});
test('shared study parameters and drawing counts do not bleed into each other',()=>{
 const p=parse('open Gold and Bitcoin side by side then add MACD 8/21/5, weekly VWAP and Fibonacci over 45 candles on both');
 assert.deepEqual(p.indicators,[{t:'macd',f:8,s:21,g:5},{t:'vwap',a:1}]);
 assert.deepEqual(p.panels.map(x=>x.drawings),[['draw fibonacci over the last 45 candles'],['draw fibonacci over the last 45 candles']]);
});
test('no plan for a single-panel indicator, bad settings, duplicates, mixed trading or scope errors',()=>{
 for(const q of ['add EMA 20 on Gold','apply ATR 14 to the first chart','add RSI 14 on panel 2','add MACD on ETH',
  'add daily VWAP, EMA 20 on the first chart','add MACD 26 12 9 on both','add EMA 20, EMA 20 on both',
  'add RSI 14 on both then add RSI 14 on each chart','add RSI 14 then cancel all orders',
  'add EMA 20 and place a buy order','add BB 20 2 on both then close my positions',
  'add EMA 20, EMA 21, EMA 22, EMA 23, EMA 24, EMA 25, EMA 26, EMA 27, EMA 28 on both',
  'add weekly VWAP then plot fib on this chart','add MACD unless gold is up','add RSI 14 on both?']){
  assert.equal(parse('open Gold and Bitcoin side by side, '+q),null,q);
 }
 assert.equal(parse('open Gold, Silver and BTC, add EMA 20 on both'),null);
 assert.equal(parse('open Gold and draw key levels then open BTC and add RSI 14 on BTC'),null);
 assert.equal(parse('compare Gold and BTC with MACD and sell Gold'),null);
});
