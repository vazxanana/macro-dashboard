import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const run=(p,q)=>tasks.run(tasks.directDrawing(q,p.env),p.env);
async function marked(...commands){
 const p=historyPage();
 for(const q of commands){
  const r=await run(p,q);
  assert.ok(r.ok,r.text);
 }
 assert.equal(p.layers.length,commands.length);
 return p;
}
function paint(layer){
 const strokes=[],fills=[],points=[];
 const context={save(){},restore(){},beginPath(){},
  moveTo(...args){points.push(args);},lineTo(...args){points.push(args);},
  rect(...args){points.push(args);},fillText(...args){points.push(args);},
  stroke(){strokes.push(this.strokeStyle);},fillRect(){fills.push(this.fillStyle);}};
 layer.paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500,height:300}})});
 assert.ok(strokes.length,'drawing should still be visible');
 return {strokes,fills,points};
}
function browse(p,q='list your drawings'){
 const result=tasks.browseDrawings(q,p.env);
 assert.ok(result?.receipt,result?.text);
 return result.receipt;
}
function style(p,receipt,index,colour){
 const result=tasks.styleBrowsedDrawing(receipt,p.env,index,colour);
 assert.ok(result.ok,result.text);
 assert.ok(result.text);
}

test('recolouring a box leaves its sibling unchanged and preserves exact removal and restore',async()=>{
 const p=await marked('draw a box over the last 20 candles','draw a box over the last 40 candles');
 const receipt=browse(p,'find your boxes'),before=p.layers.slice(),original=before.map(paint);
 style(p,receipt,1,'blue');
 const updated=p.layers.map(paint);
 assert.deepEqual(updated[0],original[0]);
 assert.deepEqual(updated[1].points,original[1].points);
 assert.deepEqual(updated[1].strokes,['#2563eb']);
 assert.notDeepEqual(updated[1].fills,original[1].fills);
 const result=await tasks.run(tasks.selectNamedRemoval(receipt,p.env,1),p.env);
 assert.ok(result.ok,result.text);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],before[0]);
 assert.ok(tasks.restoreNamedRemoval(result,p.env).ok);
 assert.deepEqual(p.layers.map(paint),updated);
});

test('Fibonacci recolouring and reset preserve coordinates and other marks',async()=>{
 const p=await marked('draw a box','draw fibonacci');
 const receipt=browse(p,'highlight your Fibonacci'),original=p.layers.map(paint);
 style(p,receipt,0,'purple');
 const [box,fib]=p.layers.map(paint);
 assert.deepEqual(box,original[0]);
 assert.deepEqual(fib.points,original[1].points);
 assert.ok(fib.strokes.every(c=>c==='#9333ea'));
 style(p,receipt,0,'reset');
 assert.deepEqual(p.layers.map(paint),original);
});

test('styling supply in a combined layer leaves demand intact and reset restores both colours',async()=>{
 const p=await marked('draw supply and demand');
 const receipt=browse(p,'show your supply zones'),original=paint(p.layers[0]);
 assert.equal(original.strokes.length,2);
 style(p,receipt,0,'gold');
 const updated=paint(p.layers[0]);
 assert.deepEqual(updated.points,original.points);
 assert.deepEqual(updated.strokes,['#d4a017',original.strokes[1]]);
 assert.notEqual(updated.fills[0],original.fills[0]);
 assert.equal(updated.fills[1],original.fills[1]);
 style(p,receipt,0,'reset');
 assert.deepEqual(paint(p.layers[0]),original);
});

test('reject forged, non-browse, stale and unsupported style requests without changing the paint',async()=>{
 const p=await marked('draw a box over the last 20 candles','draw a box over the last 40 candles');
 const original=p.layers.map(paint);
 const ambiguous=await run(p,'remove the box');
 assert.equal(tasks.namedRemovalChoices(ambiguous,p.env).length,2);
 const receipt=browse(p);
 for(const args of [[ambiguous,p.env,0,'red'],[{...receipt},p.env,0,'red'],[receipt,{...p.env},0,'red'],
  [receipt,p.env,-1,'red'],[receipt,p.env,2,'red'],[receipt,p.env,0,'#f00'],[receipt,p.env,0,'unknown']])
  assert.equal(tasks.styleBrowsedDrawing(...args).ok,false);
 p.state.activeChart=2;
 assert.equal(tasks.styleBrowsedDrawing(receipt,p.env,0,'red').ok,false);
 p.state.activeChart=1;
 p.setNow(121000);
 assert.equal(tasks.styleBrowsedDrawing(receipt,p.env,0,'red').ok,false);
 assert.deepEqual(p.layers.map(paint),original);
});
