import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartMarkupIntent;
test('the Desk request opens Gold and keeps its explicit drawing action',()=>{
 const expected={market:'xau',frame:null,drawing:'draw key levels'};
 for(const q of ['open charts on gold, and draw key levels','Open Gold and draw key levels!',
  'Saturn, open X Charts for XAU/USD, then mark the key levels.',
  'Could you please pull up the gold chart and highlight key price levels?',
  'open charts on gold draw key levels','Open Gold,draw key levels on it'])
  assert.deepEqual(parse(q),expected,q);
});

test('spoken intervals stay attached to one instrument, with futures distinct from cash markets',()=>{
 for(const [q,market,frame] of [
  ['open gold H1 chart','xau','1h'],['open the four hour chart on Gold','xau','4h'],
  ['open the chart for EUR/USD on the 15-minute timeframe','eurusd','15m'],
  ['switch to Nasdaq 100 on 1m','nas100','1m'],['open NQ','nq',null],
  ['load the MNQ chart on 5m','mnq','5m'],['open a chart for Bitcoin daily','btc','1d'],
  ['go to xcharts on BTC/USDT','btc',null],['show me the Ethereum chart','eth',null],
  ['bring up silver weekly','xag','1w'],['open 30 min XAUUSD','xau','30m']
 ])assert.deepEqual(parse(q+' then plot Fibonacci'),{market,frame,drawing:'draw fibonacci'},q);
});

test('each forwarded instruction resolves to a concrete direct chart drawing',()=>{
 const cx={visible:()=>true,replay:()=>false,TZ:'UTC'};
 const env={chartState:()=>({market:'xau',frame:'1h'}),drawingChart:()=>cx,now:Date.now};
 for(const [subject,kind] of [
  ['key levels','keyMap'],['supply and demand zones','zones'],['supply zones','supply'],
  ['demand','demand'],['S/R','sr'],['support & resistance','sr'],['highs and lows','range'],
  ['trend lines','keyMap'],['a trend line','keyMap'],['a box','box'],['a Fibonacci retracement','fib'],
  ['Fibonacci extensions','fibExtension'],['FVGs','markGaps'],['order blocks','keyMap'],
  ['market structure','keyMap'],['liquidity','liquidityMap'],['resistance','swingLevels']
 ]){
  const result=parse('open gold chart and draw '+subject);
  const steps=tasks.directDrawing(result.drawing,env);
  assert.equal(steps.length,1,subject);
  assert.equal(steps[0].do,'chartDrawing',subject);
  assert.equal(steps[0].kind,kind,subject);
 }
});

test('ambiguous targets, unsupported drawings, questions and trading actions cannot cross pages',()=>{
 for(const q of [null,{},'draw key levels','open charts and draw key levels','open the chart and draw a box',
  'show gold levels','open charts on gold and silver and draw key levels',
  'open chart on gold and draw key levels on Bitcoin','open charts on XYZ and draw key levels',
  'open charts on gold 1h 4h and mark the key levels','open gold and draw key levels then cancel my order',
  'open gold and draw key levels?','open gold and place a trade','open gold and draw buy order',
  'open gold, close all positions and draw Fibonacci','open gold then mark supply then sell',
  'open gold, and draw Fibonacci and send an order','open gold and draw key levels\nbuy',
  'open gold chart and remove Saturn marks','open gold and draw letters','open gold on 17h then plot fibonacci',
  'open gold, draw key levels; cancel pending orders','open gold and draw key levels'.padEnd(181)])
  assert.equal(parse(q),null,String(q));
});
