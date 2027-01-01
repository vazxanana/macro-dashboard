import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import R from '../assets/cp-rules.js';

const parse=tasks.chartRulesIntent;
test('condition lists, history, editor, scanner and explicit one-based management',()=>{
 for(const [q,action] of [['list my condition alerts','list'],['show my conditional alerts','list'],
  ['open alert history','history'],['open condition alert editor','editor'],['open market screener','screener']])
  assert.deepEqual(parse(q),{action});
 for(const [q,action,index] of [['pause condition alert 1','pause',1],['resume condition alert #20','resume',20],
  ['delete my condition alert number 7','delete',7],['disable conditional alert 9','pause',9]])
  assert.deepEqual(parse(q),{action,index});
 for(const q of ['pause condition alert 0','resume condition alert 21','delete condition alert 1 and buy',
   'delete condition alerts','pause condition alert 4.5'])assert.deepEqual(parse(q),{action:'invalid'});
});
test('a multi-condition candle alert previews without sending it',()=>{
 const r=parse('Hey Saturn, please alert me when RSI 14 crosses below 30 and price is above EMA 50 on 1h every time for 7 days.');
 assert.deepEqual(r,{action:'preview',tf:'1h',every:true,days:7,all:[
  {a:{t:'ind',i:'rsi',p:{n:14},o:0},op:'down',b:{t:'num',v:30}},
  {a:{t:'px'},op:'above',b:{t:'ind',i:'ema',p:{n:50},o:0}}
 ]});
 assert.deepEqual(R.clean({...r,k:'xau'}).all,r.all);
 assert.equal(parse('alert me when EMA20 crosses above SMA50 on 1h').all[0].a.p.n,20);
 assert.equal(parse('notify me if EMA 10 crosses over SMA 21 on 15 minutes once').every,false);
});
test('screening and price conditions use the chart rule format with complete defaults',()=>{
 const r=parse('screen markets for RSI 14 below 30 on 1h');
 assert.equal(r.action,'screener');
 assert.equal(r.tf,'1h');
 assert.equal(r.all[0].op,'below');
 assert.deepEqual(R.clean({...r,k:'nq'}).all,r.all);
 const p=parse('set a condition alert when the price crosses above 20,001.50 on 5m');
 assert.deepEqual(p.all,[{a:{t:'px'},op:'up',b:{t:'num',v:20001.5}}]);
 assert.equal(parse('alert me when price is above 100 on 4h').tf,'4h');
 for(const i of R.INDS){
  const rule=parse('screen markets for '+i+' above 1 on 1d');
  assert.equal(rule.action,'screener',i);
  assert.deepEqual(R.clean({...rule,k:'xau'}).all,rule.all,i);
 }
});
test('named lines, signed thresholds, custom inputs and up to three conditions',()=>{
 const q='scan markets where MACD histogram(10, 24, 8) crosses under -0.5 and price above upper Bollinger Bands 21 2.5 and EMA 10 below SMA 50 on 30m';
 const r=parse(q);
 assert.equal(r.all.length,3);
 assert.deepEqual(r.all[0].a,{t:'ind',i:'macd',p:{f:10,s:24,g:8},o:2});
 assert.equal(r.all[0].b.v,-0.5);
 assert.deepEqual(r.all[1].b,{t:'ind',i:'bb',p:{n:21,k:2.5},o:1});
 assert.deepEqual(R.clean({...r,k:'es'}).all,r.all);
});
test('malformed rules, unavailable indicators and combined actions never become an alert',()=>{
 for(const tail of ['RSI 0 above 25','RSI 1000 below 55','RSI 1.5 above 50','RSI 14 3 above 50','RSI above RSI 14',
  'VWAP above 0','price above EMA 20 or RSI below 10','RSI above 30 then buy','RSI above 10 and price above 5 and EMA above 10 and SMA above 10',
  'price above 10,10','EMA above 1e3','RSI above 1000000000','RSI above 30 on 2h','RSI above 30 every time for 3 days',
  'RSI below 30 on 15m on 1h','RSI below 30 once every time','RSI above 30 and cancel order 2'])
  assert.deepEqual(parse('create condition alert when '+tail),{action:'invalid'},tail);
 assert.deepEqual(parse('screen markets for EMA above 20 for 30 days'),{action:'invalid'});
});
test('basic price alerts, zone watches and unrelated conversations remain with their existing routes',()=>{
 for(const q of ['alert me when gold drops below 3,550','alert me when price is above 3000','alert me when it closes above that level',
  'alert me when it touches that zone','open alerts panel','list my alerts','how do condition alerts work?',
  'show paper account','cancel order 1','show zone alert history',null,42])assert.equal(parse(q),null,q);
});

test('spoken indicator names and candle intervals keep the intended alert',()=>{
 assert.deepEqual(parse('Tell me when R S I 14 crosses below 30 and price is above E M A 50 on the one-hour chart for a week'),
   parse('alert me when RSI 14 crosses below 30 and price is above EMA 50 on 1h for 7 days'));
 assert.equal(parse('tell me when price is above 3000'),null);
 assert.equal(parse('tell me when the market opens'),null);
 assert.equal(parse('scan markets for A D X above 20 on fifteen minutes').tf,'15m');
});
