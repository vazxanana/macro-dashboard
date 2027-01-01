import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const run=(p,q)=>tasks.run(tasks.directDrawing(q,p.env),p.env);
const strokes=p=>p.ops.filter(([op])=>op==='lineTo'||op==='moveTo');
for(const [q,count,field] of [
 ['trace the last 20 closes',20,'close'],
 ['Can you trace the last twenty highs?',20,'high'],
 ['draw a freehand path through the last 18 lows',18,'low'],
 ['connect the opening prices of the last 25 bars',25,'open'],
 ['sketch a line along the closing prices over the past two candles',2,'close']
]){
 test(q+' uses completed bars and one undo',async()=>{
  const p=historyPage(),steps=tasks.directDrawing(q,p.env);
  assert.equal(steps?.[0]?.kind,'freePath');
  assert.equal(steps[0].count,count);
  const result=await tasks.run(steps,p.env);
  assert.ok(result.ok,result.text);
  assert.equal(p.layers.length,1);
  p.paint();
  assert.deepEqual(strokes(p),p.bars.slice(-count-1,-1).map((bar,i)=>[i?'lineTo':'moveTo',200-count+i,100-bar[field]]));
  assert.ok((await run(p,'undo Saturn drawing')).ok);
  assert.equal(p.layers.length,0);
 });
}
for(const [q,start,high] of [
 ['draw a path from the low 10 candles ago to the high 5 candles ago to the last close',9,11],
 ['draw a path from 12.5 ten candles ago to 15 five candles ago to the last close',12.5,15],
 ['connect low ten bars ago through high five bars ago and the latest close',9,11]
]){
 test(q+' anchors by candle time and price',async()=>{
  const p=historyPage(),result=await run(p,q);
  assert.ok(result.ok,result.text);
  assert.equal(p.layers.length,1);
  p.paint();
  assert.deepEqual(strokes(p),[['moveTo',190,100-start],['lineTo',195,100-high],['lineTo',199,90]]);
  assert.ok((await run(p,'clear Saturn drawings')).ok);assert.equal(p.layers.length,0);
 });
}
test('paths reject reversed, repeated, missing, guessed or unbounded anchors',()=>{
 const p=historyPage();
 for(const q of ['trace the last 301 closes','trace the last 1 close','trace the last twenty opens then sell',
  'trace last 20 closes on ETH','explain how to trace the last 20 closes','do not draw a path from low 8 candles ago to last close',
  'draw a path from the high 4 bars ago to low 4 bars ago','draw a path from low 3 candles ago to high 4 candles ago',
  'draw a path from 0 4 bars ago to last close','draw a path from the current price to the last high'])
  assert.equal(tasks.directDrawing(q,p.env),undefined,q);
});
test('paths fail without drawing when data is missing, invalid or the active panel changes',async()=>{
 for(const alter of [p=>p.bars.splice(0,195),p=>p.bars[195].high=NaN,p=>p.bars[195].time=p.bars[194].time,p=>p.state.activeChart=2]){
  const p=historyPage(),steps=tasks.directDrawing('trace the last 20 closes',p.env);
  alter(p);
  assert.equal((await tasks.run(steps,p.env)).ok,false);
  assert.equal(p.layers.length,0);
 }
});
