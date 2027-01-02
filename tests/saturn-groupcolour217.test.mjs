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

const edit=(type,colour,all=false)=>({query:'find your '+type,colour,all});
const group=[edit('boxes','blue',true),edit('fibonacci','purple')];
const boxesAndFib=()=>marked('draw a box over the last 20 candles','draw a box over the last 40 candles','draw fibonacci');
const apply=(p,edits=group)=>{
 const result=tasks.styleDrawingGroup(edits,p.env);
 assert.ok(result.ok,result.text);
 assert.ok(result.text);
 return result;
};

test('all boxes and a unique Fibonacci change together and undo restores distinct prior paint exactly once',async()=>{
 const p=await boxesAndFib();
 assert.ok(tasks.styleBrowsedDrawing(browse(p,'find your boxes'),p.env,1,'orange').ok);
 const before=p.layers.map(paint);
 assert.notDeepEqual(before[0].strokes,before[1].strokes);
 const receipt=apply(p),updated=p.layers.map(paint);
 assert.deepEqual(updated.map(x=>x.points),before.map(x=>x.points));
 assert.deepEqual(updated.map(x=>x.strokes[0]),['#2563eb','#2563eb','#9333ea']);
 assert.equal(tasks.undoDrawingGroup({...receipt},p.env).ok,false);
 assert.deepEqual(p.layers.map(paint),updated);
 assert.ok(tasks.undoDrawingGroup(receipt,p.env).ok);
 assert.deepEqual(p.layers.map(paint),before);
 assert.equal(tasks.undoDrawingGroup(receipt,p.env).ok,false);
});

test('supply and demand on a single drawing accept separate colours, and undo restores both',async()=>{
 const p=await marked('draw supply and demand'),before=p.layers.map(paint);
 const supply=edit('supply zones','blue'),demand=edit('demand zones','orange');
 const receipt=apply(p,[supply,demand]);
 const updated=paint(p.layers[0]);
 assert.deepEqual(updated.strokes,['#2563eb','#ea580c']);
 for(const side of [0,1])assert.notEqual(updated.fills[side],before[0].fills[side]);
 assert.ok(tasks.undoDrawingGroup(receipt,p.env).ok);
 assert.deepEqual(p.layers.map(paint),before);
 for(const edits of [[supply,edit('supply zones','green')],[edit('drawings','pink',true),demand]]){
  assert.equal(tasks.styleDrawingGroup(edits,p.env).ok,false);
  assert.deepEqual(p.layers.map(paint),before);
 }
});

test('failure in a later instruction leaves all earlier targets untouched',async()=>{
 const p=await boxesAndFib(),before=p.layers.map(paint);
 for(const edits of [[],[group[1],edit('boxes','red')],[group[0],edit('supply zones','blue')],
  [group[0],edit('fibonacci','unknown')],[group[0],edit('boxes','green',true)],
  [group[0],edit('drawings','red',true)],[group[0],{query:'remove your fibonacci',colour:'red',all:true}]]){
  const label=JSON.stringify(edits);
  assert.equal(tasks.styleDrawingGroup(edits,p.env).ok,false,label);
  assert.deepEqual(p.layers.map(paint),before,label);
 }
});

test('undo fails atomically after chart changes, expiry or a newer edit to any target',async()=>{
 for(const mode of ['panel','expiry','repaint','identity','replay']){
  const p=await boxesAndFib(),receipt=apply(p);
  if(mode==='repaint')assert.ok(tasks.styleBrowsedDrawing(browse(p,'find your boxes'),p.env,1,'red').ok);
  const before=p.layers.map(paint);
  if(mode==='panel')p.state.activeChart=2;
  if(mode==='expiry')p.setNow(121000);
  if(mode==='identity')p.env.alertUserReady=()=>false;
  if(mode==='replay')p.cx.replay=()=>true;
  assert.equal(tasks.undoDrawingGroup(receipt,p.env).ok,false,mode);
  p.state.activeChart=1;
  p.cx.replay=()=>false;
  p.env.alertUserReady=()=>true;
  assert.deepEqual(p.layers.map(paint),before,mode);
 }
});
