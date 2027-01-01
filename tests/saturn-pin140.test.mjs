import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
import tasks from '../assets/pet-tasks.js';

for(const [q,shape,x,price] of [
 ['circle the last candle','circle',199],
 ['could you circle the last closed candle?','circle',199],
 ['draw a circle around the candle three bars ago','circle',197],
 ['outline the largest candle in the last 30 bars','circle',185],
 ['highlight the last red candle','circle',194],
 ['circle the last green candle','circle',199],
 ['point to the low 3 candles ago','arrow',197,9],
 ['pin the open of the last bar','arrow',199,9],
 ['mark the highest high in the last 30 candles','arrow',182,15],
 ['mark the lowest low over the last fifty bars','arrow',185,5],
 ['point at the highest close across the past 40 candles','arrow',187,11],
 ['draw an arrow pointing to the longest lower wick of the last 20 bars','arrow',185,5]
]){
 test(q+' anchors on a closed candle and supports undo',async()=>{
  const p=historyPage();
  Object.assign(p.bars.at(-1),{high:500,low:1,close:300});
  const steps=tasks.directDrawing(q,p.env);
  assert.equal(steps?.[0].kind,'pinCandle');assert.equal(steps[0].shape,shape);
  const reply=await tasks.run(steps,p.env);
  assert.ok(reply.ok,reply.text);assert.equal(p.layers.length,1,reply.text);
  p.paint();
  const points=p.ops.filter(([op])=>op==='moveTo'||op==='lineTo');
  if(shape==='circle')assert.equal(points[0]?.[1],x);
  else {
   assert.ok(points.some(([,u,v])=>u===x&&v===100-price),JSON.stringify(points));
   assert.equal(points[0][2]>100-price,steps[0].field==='low','arrow comes from below only for lows');
  }
  assert.ok((await tasks.run(tasks.directDrawing('undo Saturn drawing',p.env),p.env)).ok);
  assert.equal(p.layers.length,0);
 });
}
test('candle marks exclude unbounded, disallowed and conditional requests',()=>{
 const p=historyPage();
 for(const q of ['circle the candle 301 candles ago','circle the candle 0 bars ago','do not circle the last candle',
   'circle the next bar','circle the last candle and trade','point at the low 3 candles ago on ETH',
   'mark the highest high of the last 500 candles','circle the last candle?'])
   assert.equal(tasks.directDrawing(q,p.env),undefined,q);
});
test('missing matches, malformed candles and stale panel requests leave no marks',async()=>{
 for(const [q,change] of [
  ['circle the last bearish candle in the last 5 bars',()=>{}],
  ['circle the last candle',p=>p.bars.at(-2).high=0],
  ['circle the last candle',p=>p.state.activeChart=2],
  ['circle the candle 250 bars ago',()=>{}]
 ]){
  const p=historyPage(),steps=tasks.directDrawing(q,p.env);
  assert.equal(steps?.[0].kind,'pinCandle');change(p);
  const reply=await tasks.run(steps,p.env);
  assert.equal(reply.ok,false,q+' '+reply.text);assert.equal(p.layers.length,0);
 }
});
