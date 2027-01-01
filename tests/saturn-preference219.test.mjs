import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const run=(p,q)=>{
 const steps=tasks.directDrawing(q,p.env);
 assert.ok(steps?.length,q);
 return tasks.run(steps,p.env);
};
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


async function draw(p,q){
 const receipt=await run(p,q);
 assert.ok(receipt.ok,receipt.text);
 return p.layers.at(-1);
}

test('saved defaults apply by drawing type and explicit colours affect one request only',async()=>{
 const p=historyPage(),palette=Object.freeze({box:'blue',fib:'purple',trend:'gold'});
 p.env.drawingColours=()=>palette;
 const first=await draw(p,'draw a box over the last 20 candles');
 const explicit=await draw(p,'draw an orange box');
 const third=await draw(p,'draw a box over the last 40 candles');
 const fib=await draw(p,'draw fibonacci');
 const trend=await draw(p,'draw a trend line');
 assert.deepEqual(paint(first).strokes,['#2563eb']);
 assert.deepEqual(paint(explicit).strokes,['#ea580c']);
 assert.deepEqual(paint(third).strokes,['#2563eb']);
 assert.ok(paint(fib).strokes.every(c=>c==='#9333ea'));
 assert.deepEqual(paint(trend).strokes,['#d4a017']);
});

test('changed preferences affect new marks only, even after a full repaint',async()=>{
 const p=historyPage(),palette={box:'blue'};
 const original=await draw(p,'draw a box');
 const baseline=paint(original);
 p.env.drawingColours=()=>palette;
 const blue=await draw(p,'draw a box over the last 20 candles');
 const saved=paint(blue);
 assert.deepEqual(saved.strokes,['#2563eb']);
 palette.box='red';
 const red=await draw(p,'draw a box over the last 40 candles');
 assert.deepEqual(paint(red).strokes,['#dc2626']);
 assert.deepEqual(paint(original),baseline);
 assert.deepEqual(paint(blue),saved);
});

test('combined supply and demand use independent defaults unless a single explicit colour overrides both',async()=>{
 const p=historyPage();
 p.env.drawingColours=()=>({supply:'red',demand:'green'});
 const mixed=await draw(p,'draw supply and demand');
 const saved=paint(mixed);
 assert.deepEqual(saved.strokes,['#dc2626','#16a34a']);
 assert.notEqual(saved.fills[0],saved.fills[1]);
 const explicit=await draw(p,'draw blue supply and demand over the last 60 candles');
 assert.deepEqual(paint(explicit).strokes,['#2563eb','#2563eb']);
 const again=await draw(p,'draw supply and demand over the last 40 candles');
 assert.deepEqual(paint(again).strokes,saved.strokes);
 assert.deepEqual(paint(mixed),saved);
});

test('missing, invalid and unavailable preferences fall back to the original paint',async()=>{
 const baseline=paint(await draw(historyPage(),'draw a box'));
 for(const read of [()=>null,()=>42,()=>({box:'ultraviolet'}),()=>({box:'#abcdef'}),
  ()=>({box:{colour:'blue'}}),()=>{throw Error('unavailable');}]){
  const p=historyPage();
  p.env.drawingColours=read;
  assert.deepEqual(paint(await draw(p,'draw a box')),baseline);
  assert.deepEqual(paint(await draw(p,'draw a blue box over the last 20 candles')).strokes,['#2563eb']);
 }
});
