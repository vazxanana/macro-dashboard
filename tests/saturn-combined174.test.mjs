import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const cx={visible:()=>true,replay:()=>false,TZ:'UTC'};
const env={chartState:()=>({market:'xau',frame:'1h'}),drawingChart:()=>cx,now:Date.now};
const parse=q=>tasks.chartPanelsIntent(q)||tasks.chartMarkupIntent(q)||tasks.chartBatchIntent(q);
for(const [name,kind,min] of [
 ['regression channel','regression',5],['Donchian channel','channel',10],
 ['swing channel from lows','swingChannel',10],['swing high trend line','highTrend',10],
 ['swing low trend line','lowTrend',10],['range midpoint','mid',5],
 ['highs','range',5],['low','range',5],['highs and lows','range',5],
 ['supply and demand with Fibonacci and support and resistance','zoneMap',10],
 ['liquidity sweeps','markSweeps',5],['supply and demand','zones',10],
 ['fair value gaps','markGaps',5],['Fibonacci extensions','fibExtension',10],
 ['box','box',5],['support and resistance','sr',10],['Fibonacci','fib',10],
 ['supply','supply',10],['demand','demand',10]
])test('Desk preserves the requested window for '+name,()=>{
 const cmd=n=>'open Gold 1h and draw '+name+' over the last '+n+' bars';
 for(const n of [min,30,300]){
  const result=parse(cmd(n));
  assert.equal(result.market,'xau');
  assert.equal(result.frame,'1h');
  const step=tasks.directDrawing(result.drawing,env)?.[0];
  assert.equal(step?.kind,kind,cmd(n));assert.equal(step.count,n);
 }
 for(const n of [min-1,0,301])assert.equal(parse(cmd(n)),null,cmd(n));
});
const ema={t:'ema',n:20},rsi={t:'rsi',n:14};
const fib={drawing:'draw fibonacci'},sr={drawing:'mark support and resistance'};
test('one verb covers indicators and paired levels without losing word order',()=>{
 assert.deepEqual(parse('open Gold and add EMA 20, RSI 14 and Fibonacci'),{
  market:'xau',frame:null,steps:[{indicators:[ema,rsi]},fib]});
 assert.deepEqual(parse('draw a box over the last 25 candles, support and resistance and Fibonacci').steps,
  [{drawing:'draw a box over the last 25 candles'},sr,fib]);
 assert.deepEqual(parse('mark supply and demand, support and resistance, EMA 20 then add RSI 14').steps,
  [{drawing:'mark supply and demand'},sr,{indicators:[ema]},{indicators:[rsi]}]);
});
test('spoken counts stay with their own drawing across the chart handoff',()=>{
 const q='open Gold one hour then draw a regression channel over the last thirty candles then add EMA 20 then draw Fibonacci over the last forty candles';
 const req=parse(q);
 assert.equal(req.market,'xau');assert.equal(req.frame,'1h');
 assert.deepEqual(req.steps.map(s=>s.drawing?tasks.directDrawing(s.drawing,env)[0].count:s.indicators),[30,[ema],40]);
 assert.equal(parse('draw a box for one hundred and twenty bars, a regression channel for 30 candles and a fib').steps[0].drawing,
  'draw a box over the last 120 candles');
});
test('panel destination is distinct from a candle count introduced with for',()=>{
 const p=parse('open Gold and Bitcoin side by side then draw a box for the last 25 candles and Fibonacci on both');
 assert.deepEqual(p.panels.map(v=>v.market),['xau','btc']);
 for(const panel of p.panels)assert.deepEqual(panel.drawings,['draw a box over the last 25 candles',fib.drawing]);
});
test('no partial request when a clause, target, scope or number is invalid',()=>{
 for(const q of ['draw a box, fibonacci and cancel my order','draw a box, EMA 20, RSI 501 and Fibonacci',
  'mark supply and demand, and buy gold','open Gold and draw Fibonacci, support and resistance then sell',
  'draw a box and a rectangle','mark supply and demand, support and resistance and unknown',
  'draw a regression channel for 7.5 bars and Fibonacci','draw a box over 31 candles and add EMA 20, EMA 20',
  'open Gold and Bitcoin side by side then draw a box for 20 candles on silver',
  'open Gold and Bitcoin side by side then mark demand on this chart',
  'open Gold and Bitcoin side by side then draw a box on it and fibonacci',
  'open Gold and draw a box, a fib, support, resistance, range, supply, demand, liquidity, a channel from highs',
  'draw a box, EMA 20 and remove all orders','draw a box, RSI and Fibonacci','draw a box and Fibonacci?'])
   assert.equal(parse(q),null,q);
});
