import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
const draw=(p,q)=>tasks.run(tasks.directDrawing(q,p.env),p.env);
test('undo an older drawing by reply without affecting the newest overlay or a manual drawing',async()=>{
 const p=historyPage(),manual={};p.layers.push(manual);
 const a=await draw(p,'mark supply and demand, then draw the trendline');
 const b=await draw(p,'trace the last 20 closes');
 const later=p.layers.at(-1);
 assert.equal(tasks.drawingUndo({...a},p.env),undefined);
 const undo=tasks.drawingUndo(a,p.env);
 assert.ok(undo().ok);assert.deepEqual(p.layers,[manual,later]);
 assert.equal(undo().ok,false);
 assert.ok(tasks.drawingUndo(b,p.env)().ok);assert.deepEqual(p.layers,[manual]);
});
test('an old receipt never affects a replacement, a different market, or a different chart',async()=>{
 const p=historyPage(),a=await draw(p,'circle the last candle'),undo=tasks.drawingUndo(a,p.env);
 const other=historyPage();
 await draw(other,'circle the last candle');
 assert.equal(tasks.drawingUndo(a,other.env)().ok,false);
 assert.equal(other.layers.length,1);
 for(const [k,v] of [['market','btc'],['frame','5m'],['activeChart',2],['ready',false]]){
  const original=p.state[k];p.state[k]=v;assert.equal(undo().ok,false);p.state[k]=original;
 }
 assert.equal(p.layers.length,1);await draw(p,'clear Saturn drawings');
 await draw(p,'circle the last candle');assert.equal(undo().ok,false);assert.equal(p.layers.length,1);
});
test('a failed detach is retryable and does not lose its receipt',async()=>{
 const p=historyPage(),a=await draw(p,'draw a rectangle'),undo=tasks.drawingUndo(a,p.env);
 const detach=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=()=>{throw Error()};
 assert.equal(undo().ok,false);assert.equal(p.layers.length,1);
 p.cx.series.detachPrimitive=detach;assert.ok(undo().ok);assert.equal(p.layers.length,0);
});
