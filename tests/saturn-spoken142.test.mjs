import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const [spoken,kind,n] of [
 ['draw trend line over fifty candles','highTrend',50],
 ['Hey Saturn, please draw a trent line over the last fifty candle sticks.','highTrend',50],
 ['mark supply demand then draw a trend lion over fifty candles','drawingGroup'],
 ['mark the support and resistants over one hundred and twenty bars','sr',120],
 ['highlight support n resistance over eighty-five bars','sr',85],
 ['mark supply in demand zones','zones',50],
 ['plot the demand zone using the last twenty bars','demand',20],
 ['mark the liquid ity','liquidityMap',100],
 ['mark liquidity','liquidityMap',100],
 ['mark supply zones and demand zones on my chart','zones',50],
 ['draw a box around twenty bars','box',20],
 ['draw fibonacci over twenty bars','fib',20],
 ['mark highs and lows over one hundred and twenty bars','range',120]
]){
 test(spoken+' resolves to one undoable chart layer',async()=>{
  const p=historyPage(),q=tasks.spokenDrawing(spoken),steps=tasks.directDrawing(q,p.env);
  assert.equal(steps?.[0].kind,kind,q);
  assert.equal(steps[0].count,n,q);
  const receipt=await tasks.run(steps,p.env);
  assert.ok(receipt.ok,receipt.text);
  assert.equal(p.layers.length,1);
  assert.ok((await tasks.run(tasks.directDrawing('undo Saturn drawing',p.env),p.env)).ok);
  assert.equal(p.layers.length,0);
 });
}
test('spelling out F V G and a window preserves both',()=>{
 const p=historyPage();
 const q=tasks.spokenDrawing('mark F V G over thirty candles');
 assert.equal(q,'mark fair value gaps over the last 30 candles');
 assert.equal(tasks.directDrawing(q,p.env)[0].kind,'markGaps');
});
test('no substring matching, negation or partial group rewrites',()=>{
 for(const q of ['please do not mark supply demand','mark supply demand?','draw a trent line？',
 'Can you draw a trent line?', 'why mark support and resistants','mark liquid ity then sell',
 'buy at market then draw a trent line','mark supply demand and transfer 20',
 'draw a trent line over fifty candles on gold','draw a trent line over five candles',
 'mark supply demand and draw a box over zero candles','mark supply demand over three hundred and one bars',
 'mark supply demand over twenty or fifty bars','mark the liquidity of my order','mark liquid ity\nsell',
 'draw a trent line then clear the chart','draw on chart','undo Saturn drawing',null,false,{}])
  assert.equal(tasks.spokenDrawing(q),q);
});
