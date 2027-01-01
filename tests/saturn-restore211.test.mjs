import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const run=(p,q)=>tasks.run(tasks.directDrawing(q,p.env),p.env);
const remove='remove your Fibonacci and box';
async function marked(){
 const p=historyPage();
 for(const q of ['draw fibonacci','draw a box']){
  const r=await run(p,q);
  assert.ok(r.ok,r.text);
 }
 assert.equal(p.layers.length,2);
 return p;
}

test('remove selected layers and restore from the original receipt once, leaving other layers attached',async()=>{
 const p=await marked(),old=p.layers.slice(),manual={};
 p.layers.push(manual);
 await run(p,'draw a trend line');
 const trend=p.layers.at(-1);
 const r=await run(p,'remove the fib and the box but keep the trend line');
 assert.ok(r.ok,r.text);
 assert.deepEqual(p.layers,[manual,trend]);
 assert.equal(tasks.canRestoreNamedRemoval({...r},p.env),false);
 assert.equal(tasks.canRestoreNamedRemoval(r,p.env),true);
 assert.ok(tasks.restoreNamedRemoval(r,p.env).ok);
 assert.ok(old.every(layer=>p.layers.includes(layer)));
 assert.ok(p.layers.includes(trend)&&p.layers.includes(manual));
 assert.equal(tasks.restoreNamedRemoval(r,p.env).ok,false);
 assert.equal(p.layers.length,4);
});

test('no partial removal if a target or protected mark is missing, or a copy is ambiguous',async()=>{
 const p=await marked();
 for(const q of ['remove the box and the trend line','remove the fib and the box but keep the trend line',remove]){
  if(q===remove)assert.ok((await run(p,'draw a box over the last 20 candles')).ok);
  const before=p.layers.slice();
  assert.equal((await run(p,q)).ok,false,q);
  assert.deepEqual(p.layers,before);
 }
 const result=await run(p,'remove all boxes and the last Fibonacci');
 assert.ok(result.ok,result.text);
 assert.equal(p.layers.length,0);
 assert.ok(tasks.restoreNamedRemoval(result,p.env).ok);
 assert.equal(p.layers.length,3);
});

test('expiry, identity mismatch, replay, changed drawings or another chart invalidate restore',async()=>{
 for(const mode of ['time','account','replay','panel','frame','drawing','dispose']){
  const p=await marked(),r=await run(p,remove);
  assert.ok(r.ok,r.text);
  if(mode==='time')p.setNow(121001);
  if(mode==='account')p.env.alertUserReady=()=>false;
  if(mode==='replay')p.cx.replay=()=>true;
  if(mode==='panel')p.state.activeChart=2;
  if(mode==='frame')p.state.frame='4h';
  if(mode==='drawing')await run(p,'draw a trend line');
  if(mode==='dispose')tasks.clearDrawings(p.env);
  const before=p.layers.slice();
  assert.equal(tasks.restoreNamedRemoval(r,p.env).ok,false,mode);
  assert.deepEqual(p.layers,before,mode);
 }
});

test('failed second detach reattaches the first and allows a fresh attempt',async()=>{
 const p=await marked(),old=p.layers.slice(),detach=p.cx.series.detachPrimitive;
 let n=0;
 p.cx.series.detachPrimitive=layer=>{if(++n===2)throw Error('detach failed');detach(layer);};
 assert.equal((await run(p,remove)).ok,false);
 assert.ok(old.every(x=>p.layers.includes(x)));
 assert.equal(p.layers.length,2);
 assert.ok((await run(p,remove)).ok);
 assert.equal(p.layers.length,0);
});
