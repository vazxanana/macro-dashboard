import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const run=(p,q)=>tasks.run(tasks.directDrawing(q,p.env),p.env);
async function boxes(){
 const p=historyPage();
 for(const q of ['draw a box over the last 20 candles','draw a box over the last 40 candles']){
  const result=await run(p,q);
  assert.ok(result.ok,result.text);
 }
 const receipt=await run(p,'remove the box');
 assert.equal(tasks.namedRemovalChoices(receipt,p.env).length,2);
 return {...p,receipt,before:p.layers.slice()};
}

function glowing(layer,trace=[]){
 const strokes=[],stack=[];
 const context={save(){stack.push([this.shadowColor,this.shadowBlur]);},
  restore(){[this.shadowColor,this.shadowBlur]=stack.pop();},
  beginPath(){},moveTo(){},lineTo(){},rect(){},fillText(){},fillRect(){},
  stroke(){trace.push([this.strokeStyle,this.shadowBlur===12]);strokes.push([this.shadowColor,this.shadowBlur]);}};
 layer.paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500,height:300}})});
 assert.ok(strokes.length,'box should remain visible');
 assert.equal(stack.length,0,'canvas state restored');
 return strokes.some(([color,blur])=>color==='#ffac33'&&blur>0);
}

test('preview highlights only the hovered box without changing chart contents or consuming the choice',async()=>{
 const {env,receipt,layers,before}=await boxes();
 const names=tasks.namedRemovalChoices(receipt,env);
 assert.deepEqual(layers.map(layer=>glowing(layer)),[false,false]);
 const cleanup=tasks.previewNamedRemoval(receipt,env,1);
 assert.equal(typeof cleanup,'function');
 assert.deepEqual(layers.map(layer=>glowing(layer)),[false,true]);
 assert.deepEqual(tasks.namedRemovalChoices(receipt,env),names);
 cleanup();
 cleanup();
 assert.deepEqual(layers.map(layer=>glowing(layer)),[false,false]);
 assert.deepEqual(layers,before);
});

test('preview followed by removal and restore keeps the intended drawing and leaves no highlight',async()=>{
 const {env,receipt,layers,before}=await boxes();
 const cleanup=tasks.previewNamedRemoval(receipt,env,0);
 assert.equal(typeof cleanup,'function');
 const result=await tasks.run(tasks.selectNamedRemoval(receipt,env,1),env);
 assert.ok(result.ok,result.text);
 assert.equal(tasks.previewNamedRemoval(receipt,env,0),null);
 cleanup();
 assert.equal(layers.length,1);
 assert.equal(layers[0],before[0]);
 assert.ok(tasks.restoreNamedRemoval(result,env).ok);
 assert.ok(before.every(layer=>layers.includes(layer)));
 assert.deepEqual(layers.map(layer=>glowing(layer)),[false,false]);
});

test('preview rejects invalid indexes, forged receipts, changed charts, expired choices and stale layer sets',async()=>{
 const p=await boxes(),{env,receipt}=p;
 for(const i of [-1,2,null,undefined,0.5,'1'])assert.equal(tasks.previewNamedRemoval(receipt,env,i),null);
 assert.equal(tasks.previewNamedRemoval({...receipt},env,0),null);
 assert.equal(tasks.previewNamedRemoval(receipt,{...env},0),null);
 assert.deepEqual(p.layers.map(layer=>glowing(layer)),[false,false]);
 for(const mode of ['panel','expiry','drawing','replay','dispose']){
  const next=await boxes();
  if(mode==='panel')next.state.activeChart=2;
  if(mode==='expiry')next.setNow(121000);
  if(mode==='drawing')assert.ok((await run(next,'draw a trend line')).ok);
  if(mode==='replay')next.cx.replay=()=>true;
  if(mode==='dispose')tasks.clearDrawings(next.env);
  const before=next.layers.slice();
  assert.equal(tasks.previewNamedRemoval(next.receipt,next.env,0),null,mode);
  assert.deepEqual(next.layers,before,mode);
 }
});

test('rapid hover changes ignore late cleanup and stop painting on expiry',async()=>{
 const {env,receipt,layers,setNow}=await boxes();
 const clearFirst=tasks.previewNamedRemoval(receipt,env,0);
 const clearSecond=tasks.previewNamedRemoval(receipt,env,1);
 try{
  clearFirst();
  assert.deepEqual(layers.map(layer=>glowing(layer)),[false,true]);
  setNow(121000);
  assert.deepEqual(layers.map(layer=>glowing(layer)),[false,false]);
 }finally{clearSecond();}
});

test('previewing demand in a two-sided zone leaves supply and the other layer unlit',async()=>{
 const p=historyPage();
 for(const text of ['draw supply and demand','draw supply and demand over the last 20 candles'])
  assert.ok((await run(p,text)).ok);
 const receipt=await run(p,'remove demand');
 const clear=tasks.previewNamedRemoval(receipt,p.env,0);
 assert.equal(typeof clear,'function');
 const trace=[];
 try{
  assert.equal(glowing(p.layers[0],trace),true);
  assert.deepEqual(trace,[['#e86464',false],['#21bbaa',true]]);
  assert.equal(glowing(p.layers[1]),false);
 }finally{clear();}
 assert.equal(glowing(p.layers[0]),false);
});
