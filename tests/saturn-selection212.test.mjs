import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const run=(p,q)=>tasks.run(tasks.directDrawing(q,p.env),p.env);
async function ambiguous(group=false){
 const p=historyPage();
 const commands=['draw a box over the last 20 candles','draw a box over the last 40 candles'];
 if(group)commands.push('draw fibonacci','draw a trend line');
 for(const q of commands){
  const result=await run(p,q);
  assert.ok(result.ok,result.text);
 }
 assert.equal(p.layers.length,commands.length);
 const before=p.layers.slice();
 const receipt=await run(p,group?'remove the fib and the box but keep the trend line':'remove the box');
 assert.equal(receipt.ok,false,receipt.text);
 assert.deepEqual(p.layers,before);
 return {...p,receipt,before};
}

test('distinct box choices select the specified drawing once and allow one restore',async()=>{
 for(const index of [0,1]){
  const {env,receipt,before,layers}=await ambiguous();
  const choices=tasks.namedRemovalChoices(receipt,env);
  assert.equal(choices.length,2);
  assert.ok(choices.every(label=>typeof label==='string'&&label.trim()));
  assert.equal(new Set(choices).size,2);
  const steps=tasks.selectNamedRemoval(receipt,env,index);
  assert.equal(steps.length,1);
  assert.deepEqual(layers,before);
  assert.equal(tasks.selectNamedRemoval(receipt,env,1-index),null);
  const result=await tasks.run(steps,env);
  assert.ok(result.ok,result.text);
  assert.equal(layers.length,1);
  assert.equal(layers[0],before[1-index]);
  assert.equal((await tasks.run(steps,env)).ok,false);
  assert.equal(layers.length,1);
  assert.equal(tasks.namedRemovalChoices(receipt,env),null);
  assert.ok(tasks.restoreNamedRemoval(result,env).ok);
  assert.equal(tasks.restoreNamedRemoval(result,env).ok,false);
  assert.equal(layers.length,2);
  assert.ok(before.every(layer=>layers.includes(layer)));
 }
});

test('choosing one box also removes Fibonacci, preserves trend and manual marks, and restores both targets',async()=>{
 const {env,receipt,before,layers}=await ambiguous(true);
 const manual={};
 layers.push(manual);
 assert.equal(tasks.namedRemovalChoices(receipt,env).length,2);
 const result=await tasks.run(tasks.selectNamedRemoval(receipt,env,1),env);
 assert.ok(result.ok,result.text);
 assert.deepEqual(layers,[before[0],before[3],manual]);
 assert.ok(tasks.restoreNamedRemoval(result,env).ok);
 assert.equal(layers.length,5);
 assert.ok([...before,manual].every(layer=>layers.includes(layer)));
});

test('forged receipts, malformed indexes, and copied steps cannot remove drawings',async()=>{
 const {env,receipt,before,layers}=await ambiguous();
 for(const fake of [{...receipt},null,{}]){
  assert.equal(tasks.namedRemovalChoices(fake,env),null);
  assert.equal(tasks.selectNamedRemoval(fake,env,0),null);
 }
 for(const i of [-1,2,0.5,NaN,'0',null,undefined])assert.equal(tasks.selectNamedRemoval(receipt,env,i),null);
 const steps=tasks.selectNamedRemoval(receipt,env,0);
 assert.equal((await tasks.run(structuredClone(steps),env)).ok,false);
 assert.deepEqual(layers,before);
});

test('stale selections cannot act on a changed panel, session or set of drawings',async()=>{
 for(const mode of ['expiry','identity','replay','panel','frame','drawing','dispose']){
  const p=await ambiguous(),{env,receipt}=p;
  assert.equal(tasks.namedRemovalChoices(receipt,env).length,2);
  if(mode==='expiry')p.setNow(999999);
  if(mode==='identity')env.alertUserReady=()=>false;
  if(mode==='replay')p.cx.replay=()=>true;
  if(mode==='panel')p.state.activeChart=2;
  if(mode==='frame')p.state.frame='4h';
  if(mode==='drawing')assert.ok((await run(p,'draw a trend line')).ok);
  if(mode==='dispose')tasks.clearDrawings(env);
  const before=p.layers.slice();
  assert.equal(tasks.namedRemovalChoices(receipt,env),null,mode);
  assert.equal(tasks.selectNamedRemoval(receipt,env,0),null,mode);
  assert.deepEqual(p.layers,before,mode);
 }
});

test('changes after selection still block execution of the entire group',async()=>{
 const p=await ambiguous(true);
 const steps=tasks.selectNamedRemoval(p.receipt,p.env,0);
 assert.equal(steps.length,1);
 assert.ok((await run(p,'draw a box')).ok);
 const before=p.layers.slice();
 assert.equal((await tasks.run(steps,p.env)).ok,false);
 assert.deepEqual(p.layers,before);
});

test('only the issuing environment can select a drawing within two minutes',async()=>{
 const {env,setNow,receipt}=await ambiguous();
 const other={...env};
 assert.equal(tasks.namedRemovalChoices(receipt,other),null);
 assert.equal(tasks.selectNamedRemoval(receipt,other,0),null);
 setNow(120999);
 assert.equal(tasks.namedRemovalChoices(receipt,env).length,2);
 setNow(121000);
 assert.equal(tasks.selectNamedRemoval(receipt,env,0),null);
});

test('switching to replay consumes the pending selection even on failure',async()=>{
 const {env,cx,receipt,layers,before}=await ambiguous();
 const steps=tasks.selectNamedRemoval(receipt,env,0);
 cx.replay=()=>true;
 assert.equal((await tasks.run(steps,env)).ok,false);
 cx.replay=()=>false;
 assert.equal((await tasks.run(steps,env)).ok,false);
 assert.deepEqual(layers,before);
});
