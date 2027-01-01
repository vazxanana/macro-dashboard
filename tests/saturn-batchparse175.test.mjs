import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.chartBatchIntent;
const macd={t:'macd',f:12,s:26,g:9},bb={t:'bb',n:20,k:2},atr={t:'atr',n:14};
const keys={drawing:'draw key levels'},fib={drawing:'draw fibonacci'};

test('multiple native studies travel together before the drawing on the requested chart',()=>{
 for(const q of [
  'open Gold 1h and add MACD 12 26 9, Bollinger Bands 20 2, ATR 14 then draw key levels',
  'open Gold H1, add MACD 12/26/9, BB 20/2 & average true range fourteen then mark key levels',
  'Can you open the hourly Gold chart then add M A C D, Bollinger Bands and A T R fourteen, then plot key levels?'
 ])assert.deepEqual(parse(q),{market:'xau',frame:'1h',steps:[{indicators:[macd,bb,atr]},keys]},q);
});
test('commas in numeric settings stay with the right indicator',()=>{
 assert.deepEqual(parse('add MACD 8, 21, 5 and Bollinger Bands 30, 3 then plot Fibonacci').steps,
  [{indicators:[{t:'macd',f:8,s:21,g:5},{t:'bb',n:30,k:3}]},fib]);
});
test('relative order preserved across steps including repeated types at distinct periods',()=>{
 assert.deepEqual(parse('add WMA 20, daily VWAP and Fibonacci').steps,[{indicators:[{t:'wma',n:20},{t:'vwap',a:0}]},fib]);
 assert.deepEqual(parse('draw key levels then add WMA 20, weekly VWAP and SMA 30 then plot Fibonacci then add WMA 70 and VWAP monthly').steps,
  [keys,{indicators:[{t:'wma',n:20},{t:'vwap',a:1},{t:'sma',n:30}]},fib,{indicators:[{t:'wma',n:70},{t:'vwap',a:2}]}]);
});
for(const [name,t] of [['weighted moving average','wma'],['Hull moving average','hma'],['SMMA','smma'],
 ['DEMA','dema'],['TEMA','tema'],['average true range','atr'],['ADX','adx'],['commodity channel index','cci'],
 ['Williams %R','willr'],['money flow index','mfi'],['Donchian channel','donch']]){
 test('spoken period passed to '+t,()=>{
  const q='open NQ 15m, add '+name+' twenty then mark support and resistance';
  assert.deepEqual(parse(q),{market:'nq',frame:'15m',steps:[{indicators:[{t,n:20}]},{drawing:'mark support and resistance'}]});
 });
}
test('legacy study routes and drawing-only requests retain their meaning',()=>{
 assert.equal(parse('add RSI 14 and EMA 20'),null);
 assert.equal(parse('draw a Donchian channel'),null);
 assert.equal(parse('show MACD'),null);
 assert.deepEqual(parse('add MACD').steps,[{indicators:[macd]}]);
 assert.deepEqual(parse('plot Bollinger Bands').steps,[{indicators:[bb]}]);
 assert.deepEqual(parse('open Gold and add monthly VWAP').steps,[{indicators:[{t:'vwap',a:2}]}]);
});
test('unknown or ambiguous options never leave a partially executable indicator plan',()=>{
 for(const phrase of ['MACD 26 12 9','MACD 12 12 9','MACD 8 21','MACD 0 26 9','MACD 12 501 9',
  'BB 1 2','Bollinger Bands 20 0','BB 20 2.5','BB 20 11','WMA 501','DEMA -10','ATR 14.3','VWAP quarterly',
  'MACD, MACD 12/26/9','daily VWAP and VWAP','BB and Bollinger Bands 20 2','ATR 14 and average true range fourteen',
  'MACD and exit all trades','ATR 14 then cancel pending orders','weekly VWAP on Silver','ATR 14 if price falls',
  'BB 20 and unknown','WMA 20, HMA 20, TEMA 10, DEMA 10, RSI 14, ADX 10, CCI 14, ATR 14, MACD']){
   const q='open Gold then add '+phrase+' then draw key levels';
   assert.equal(parse(q),null,q);
 }
});
