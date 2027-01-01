import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
import tasks from '../assets/pet-tasks.js';

for(const [q,kind,count=50] of [
 ['draw a linear regression channel','regression'],
 ['Can you draw me a Donchian channel over the last 25 bars on my chart?','channel',25],
 ['draw the range midline for the last 30 candles','mid',30],
 ['draw a parallel channel along swing lows','swingChannel'],
 ['mark liquidity sweeps','markSweeps'],
 ['mark repeated support and resistance','repeated'],
 ['create 10 candle volatility bands at 2 standard deviations','deviation',10],
 ['draw a trendline through the highs','highTrend'],
 ['mark a low trendline','lowTrend'],
 ['mark FVG','markGaps'],
 ['draw supply zones and demand zones','zones'],
 ['mark S/R levels','sr'],
 ['highlight the range box across the last 20 bars','box',20]
]){
 test(q+' draws immediately and leaves undo available',async()=>{
  const p=historyPage();
  if(kind==='markSweeps')p.bars[198].high=20;
  if(kind==='markGaps')p.bars.forEach((bar,i)=>Object.assign(bar,i<191?{open:10,high:11,low:9,close:10}:
   i===191?{open:10,high:16,low:9,close:15}:{open:15,high:16,low:14,close:15}));
  const steps=tasks.directDrawing(q,p.env);
  assert.equal(steps?.[0].kind,kind);assert.equal(steps[0].count,count);
  const r=await tasks.run(steps,p.env);assert.ok(r.ok,r.text);
  assert.equal(p.layers.length,1,r.text);assert.doesNotMatch(r.text,/approve drawing/i);
  assert.ok((await tasks.run(tasks.directDrawing('undo Saturn drawing',p.env),p.env)).ok);
  assert.equal(p.layers.length,0);
 });
}
test('aliases keep requests scoped to explicit drawings on the original chart',async()=>{
 const p=historyPage();
 for(const q of ['draw FVG then sell','explain linear regression channel','do not mark S/R levels',
  'mark FVG?','draw a Donchian channel over 301 bars','draw a trendline through the highs on ETH'])
  assert.equal(tasks.directDrawing(q,p.env),undefined,q);
 const steps=tasks.directDrawing('draw a regression channel',p.env);
 p.state.activeChart=2;
 assert.equal((await tasks.run(steps,p.env)).ok,false);assert.equal(p.layers.length,0);
});
