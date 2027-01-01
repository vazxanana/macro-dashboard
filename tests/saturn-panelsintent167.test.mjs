import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartPanelsIntent;
const key='draw key levels',fib='draw fibonacci',zones='mark supply and demand',sr='mark support and resistance';
const row=(market,frame,...drawings)=>({market,frame,drawings});

test('side by side requests distribute shared drawings to all the named charts',()=>{
 for(const q of [
  'open gold and bitcoin side by side and draw key levels on both',
  'Saturn, open X Charts for XAU/USD & BTC/USDT side-by-side, mark the key levels.',
  'Can you please open gold and bitcoin and plot key levels on each chart?',
  'compare Gold vs Bitcoin and highlight key levels on both charts'
 ])assert.deepEqual(parse(q),{panels:[row('xau',null,key),row('btc',null,key)]},q);
 assert.deepEqual(parse('open Gold 1h and BTC 4h side by side and mark supply and demand on both'),
  {panels:[row('xau','1h',zones),row('btc','4h',zones)]});
 assert.deepEqual(parse('open gold, silver, NQ and bitcoin and mark support and resistance then plot Fibonacci on all charts'),
  {panels:['xau','xag','nq','btc'].map(k=>row(k,null,sr,fib))});
});

test('per-market drawings stay tied to specific instruments or panel numbers',()=>{
 for(const q of [
  'open gold 1h and draw key levels, then open bitcoin 4h and plot fibonacci',
  'open Gold H1 and Bitcoin H4 side by side, draw key levels on gold and plot fibonacci on bitcoin',
  'open 1h gold and 4h BTC, plot fibonacci on the second chart and draw key levels on the first',
  'open gold 1h and bitcoin 4h, draw key levels on panel 1 then plot fib on chart 2'
 ])assert.deepEqual(parse(q),{panels:[row('xau','1h',key),row('btc','4h',fib)]},q);
 assert.deepEqual(parse('open gold 1h and draw key levels then mark supply and demand, then open NQ and mark support & resistance'),
  {panels:[row('xau','1h',key,zones),row('nq',null,sr)]});
});

test('one instrument on multiple frames is unambiguous only with explicit intervals',()=>{
 assert.deepEqual(parse('open gold 1h and 4h and draw key levels on both'),
  {panels:[row('xau','1h',key),row('xau','4h',key)]});
 assert.deepEqual(parse('open gold 15m, 1h and 4h side by side, draw key levels on all'),
  {panels:['15m','1h','4h'].map(tf=>row('xau',tf,key))});
 assert.deepEqual(parse('open gold 1h and 4h and draw key levels on gold 4h and plot fib on gold 1h'),
  {panels:[row('xau','1h',fib),row('xau','4h',key)]});
});

test('reject every panel when a target, action, scope or copy count cannot be resolved',()=>{
 for(const q of [
  null,{},'open gold and draw key levels','open gold and silver and draw key levels',
  'open gold and bitcoin side by side','open gold and BTC side by side and buy gold',
  'open gold and BTC side by side and draw key levels then cancel my order',
  'open gold and bitcoin side by side and draw key levels on ETH',
  'open gold and bitcoin side by side and draw key levels on panel 1',
  'open gold and bitcoin and draw key levels on both then plot fib on chart 3',
  'open gold and bitcoin and draw key levels on both then plot fib on gold 1h',
  'open gold and bitcoin and draw key levels on both?','open gold and unknown and draw key levels on both',
  'open gold and XAUUSD and draw key levels on both','open gold and gold 1h and draw key levels on both',
  'open gold 1h and 4h and draw key levels on both then plot fib on gold',
  'open gold 1h and H1 and draw key levels on both','open gold 13m and bitcoin and draw key levels on both',
  'open gold and 4h and draw key levels on both','open gold and BTC and ETH and draw key levels on both',
  'open gold, silver, BTC, ETH and NQ and draw key levels on all',
  'open gold, silver and BTC side by side, draw key levels and plot fibonacci then mark supply and demand',
  'open gold and bitcoin and draw key levels on both and plot key levels on both',
  'open gold and bitcoin and draw key levels on both then delete all marks',
  'open gold and draw key levels then open silver then open BTC and plot fib',
  'open gold and bitcoin then draw key levels on both\\nbuy'
 ])assert.equal(parse(q),null,String(q));
});
