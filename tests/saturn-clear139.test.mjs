import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
import tasks from '../assets/pet-tasks.js';

const direct=(p,q='clear Saturn drawings')=>tasks.run(tasks.directDrawing(q,p.env),p.env);
test('clear Saturn drawings only removes his active overlays and is safe to repeat',async()=>{
 const p=historyPage(),manual={};
 p.layers.push(manual);
 for(const q of ['mark highs','mark lows','draw a rectangle']){
  const r=await direct(p,q);
  assert.ok(r.ok,r.text);
 }
 assert.equal(p.layers.length,4);
 const result=await direct(p,'remove Saturn draws and marks');
 assert.match(result.text,/Removed 3 Saturn drawings/);
 assert.deepEqual(p.layers,[manual]);
 assert.equal((await direct(p,'undo Saturn drawing')).ok,false);
 assert.match((await p.ask('clear Saturn drawings')).text,/No Saturn drawings/);
});
test('clear is owner-specific and excludes questions, mixed and negative requests',()=>{
 for(const q of ['clear my drawings','clear drawings','delete all marks','remove Saturn drawing 1','do not clear Saturn drawings','clear Saturn drawings and mine','clear Saturn drawings?','remove Saturn drawings then buy']){
  assert.equal(tasks.directDrawing(q,{}),undefined,q);
 }
 for(const q of ['erase your drawings','delete Saturn’s marks','clear all your drawings from this chart','Saturn, remove your marks please']){
  assert.equal(tasks.directDrawing(q,{})?.[0]?.kind,'clearSaturn',q);
 }
});
test('clear leaves other panels intact and targets the current saved market',async()=>{
 const p=historyPage(),other=historyPage(),calls=[];
 assert.ok((await direct(p,'mark highs')).ok);
 p.env.drawingChart=()=>other.cx;
 p.state.activeChart=2;
 p.env.deskCan=what=>what==='clearSaturnLines';
 p.env.desk=async step=>{calls.push(step);return {removed:2,kept:1};};
 assert.ok((await direct(p,'mark lows')).ok);
 const r=await direct(p);
 assert.match(r.text,/Removed 3 Saturn drawings.*Kept 1 protected/);
 assert.deepEqual(calls,[{do:'clearSaturnLines',k:p.state.market,panel:2}]);
 assert.equal(p.layers.length,1);assert.equal(other.layers.length,0);
});
test('failed detach stays tracked for retry, and a failed saved cleanup is reported',async()=>{
 const p=historyPage();
 await direct(p,'mark highs');
 const detach=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=()=>{throw Error('busy');};
 assert.equal((await direct(p)).ok,false);
 assert.equal(p.layers.length,1);
 p.cx.series.detachPrimitive=detach;
 p.env.deskCan=()=>true;p.env.desk=async()=>{throw Error('offline');};
 const r=await direct(p);
 assert.equal(r.ok,false);assert.match(r.text,/Removed 1 Saturn drawing/);
 assert.equal(p.layers.length,0);
});
