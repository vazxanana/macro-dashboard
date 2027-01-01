import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const fib='draw fibonacci over the last 50 candles';
const levels='mark highs and lows over the last 50 candles';
function fixture(options){
 const page=historyPage(),b=page.bars;
 b[197].high=15;
 b[198].low=5;
 // Neither the breakout nor the live candle sets the anchors.
 Object.assign(b[199],{high:30,low:2});
 Object.assign(b[200],{high:40,low:1});
 const snapshot={from:b[196].time,to:b[199].time,high:15,low:5,
  bars:b.slice(196,200).map(c=>[c.time,c.high,c.low]),...options};
 const plan=(command=options.edge?levels:fib)=>tasks.directDrawing(command,page.env,null,null,snapshot);
 return {...page,snapshot,plan};
}

test('explicit session direction determines 0% and 100% even when the high occurred first',async()=>{
 for(const direction of ['up','down']){
  const p=fixture({direction}),steps=p.plan();
  assert.deepEqual(steps[0].sessionSnapshot,p.snapshot);
  assert.equal(steps[0].count,50);
  const receipt=await tasks.run(steps,p.env);
  assert.ok(receipt.ok,receipt.text);
  p.paint();
  const lines=p.ops.filter(([op])=>op==='moveTo');
  assert.equal(lines.length,7);
  assert.deepEqual(lines.map(([,x])=>x),Array(7).fill(197));
  assert.deepEqual([lines[0][2],lines[3][2],lines[6][2]],direction==='up'?[85,90,95]:[95,90,85]);
  assert.ok((await p.ask('undo Saturn drawing')).ok);
  assert.equal(p.layers.length,0);
 }
});

test('each session edge draws only its own level from the start of the range',async()=>{
 for(const edge of ['high','low']){
  const p=fixture({edge});
  assert.ok((await tasks.run(p.plan(),p.env)).ok);
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[['moveTo',196,edge==='high'?85:95]]);
 }
});

test('reject missing or invalid direction, conflicting scope and coincident extremes',()=>{
 for(const options of [{},{direction:'left'},{direction:'up',edge:'low'},{edge:'both'}])
  assert.equal(fixture(options).plan(),undefined);
 const p=fixture({direction:'down'});
 p.bars[198].high=p.snapshot.bars[2][1]=15;
 assert.equal(p.plan(),undefined);
});

test('reject a revised trigger at run time and detach on a wick change during attachment',async()=>{
 for(const mode of ['run','attach']){
  const p=fixture({direction:'up'}),steps=p.plan();
  if(mode==='run')p.bars[199].high++;
  else p.cx.series.attachPrimitive=layer=>{p.layers.push(layer);p.bars[196].high++;};
  assert.equal((await tasks.run(steps,p.env)).ok,false);
  assert.equal(p.layers.length,0);
 }
});

test('manual approval rechecks the exact snapshot without switching to the rolling window',async t=>{
 const prior=globalThis.AureumSaturnMap;
 t.after(()=>{if(prior===undefined)delete globalThis.AureumSaturnMap;else globalThis.AureumSaturnMap=prior;});
 globalThis.AureumSaturnMap={preferences:()=>({instant:false})};
 for(const stale of [false,true]){
  const p=fixture({direction:'up'});
  const preview=await tasks.run(p.plan('draw fibonacci retracement over the last 50 candles'),p.env);
  assert.ok(preview.ok,preview.text);
  assert.equal(p.layers.length,0);
  if(stale)p.bars[196].time++;
  const approval=await p.ask('approve drawing');
  assert.equal(approval.ok,!stale,approval.text);
  assert.equal(p.layers.length,stale?0:1);
 }
});
