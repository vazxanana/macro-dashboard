import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function draw(p,q){
 const result=await tasks.run(tasks.directDrawing(q,p.env),p.env);
 assert.ok(result.ok,result.text);
}

async function marked(){
 const p=historyPage();
 for(const q of ['draw a box over the last 20 candles','draw fibonacci','draw a box over the last 40 candles'])await draw(p,q);
 assert.equal(p.layers.length,3);
 return p;
}

function browse(p,q){
 const result=tasks.browseDrawings(q,p.env);
 assert.ok(result?.text,q);
 assert.ok(result.receipt,result.text);
 return {receipt:result.receipt,names:tasks.namedRemovalChoices(result.receipt,p.env)};
}

test('browse only Saturn marks on this chart, with no edits or automatic removal',async()=>{
 const p=await marked();
 p.layers.push({});
 const before=p.layers.slice();
 for(const query of ['show my Saturn drawings','list your drawings']){
  const {names}=browse(p,query);
  assert.equal(names.length,3);
  assert.match(names[0],/20 candles/i);
  assert.match(names[1],/fib/i);
  assert.match(names[2],/40 candles/i);
 }
 const fib=browse(p,'highlight your Fibonacci');
 assert.equal(fib.names.length,1);
 assert.match(fib.names[0],/fib/i);
 const clear=tasks.previewNamedRemoval(fib.receipt,p.env,0);
 assert.equal(typeof clear,'function');
 clear();
 assert.deepEqual(p.layers,before);
});

test('filtered box selection previews, removes and restores exactly one mark',async()=>{
 const p=await marked(),before=p.layers.slice();
 const {names,receipt}=browse(p,'find your boxes');
 assert.equal(names.length,2);
 assert.match(names[1],/40 candles/i);
 const clear=tasks.previewNamedRemoval(receipt,p.env,1);
 assert.equal(typeof clear,'function');
 clear();
 assert.deepEqual(p.layers,before);
 const result=await tasks.run(tasks.selectNamedRemoval(receipt,p.env,1),p.env);
 assert.ok(result.ok,result.text);
 assert.deepEqual(p.layers,before.slice(0,2));
 assert.equal(tasks.selectNamedRemoval(receipt,p.env,0),null);
 assert.ok(tasks.restoreNamedRemoval(result,p.env).ok);
 assert.equal(p.layers.length,3);
 assert.ok(before.every(layer=>p.layers.includes(layer)));
});

test('supply preview on combined zones leaves all drawings attached',async()=>{
 const p=historyPage();
 await draw(p,'draw supply and demand');
 const before=p.layers.slice();
 const {receipt,names}=browse(p,'show your supply zones');
 assert.equal(names.length,1);
 assert.match(names[0],/supply/i);
 const clear=tasks.previewNamedRemoval(receipt,p.env,0);
 assert.equal(typeof clear,'function');
 clear();
 assert.deepEqual(p.layers,before);
});

test('stale browse receipts cannot select or preview on changed charts',async()=>{
 for(const mode of ['panel','market','drawing','expiry']){
  const p=await marked(),{receipt}=browse(p,'list your drawings');
  if(mode==='panel')p.state.activeChart=2;
  if(mode==='market')p.state.market='nq';
  if(mode==='drawing')await draw(p,'draw a trend line');
  if(mode==='expiry')p.setNow(121000);
  const before=p.layers.slice();
  assert.equal(tasks.previewNamedRemoval(receipt,p.env,0),null,mode);
  assert.equal(tasks.selectNamedRemoval(receipt,p.env,0),null,mode);
  assert.deepEqual(p.layers,before);
 }
});

test('empty matches return no selectable receipt and unrelated requests pass through',async()=>{
 const p=historyPage();
 for(const q of ['list your drawings','find your boxes']){
  const result=tasks.browseDrawings(q,p.env);
  assert.ok(result?.text,q);
  assert.equal(result.receipt,null);
 }
 await draw(p,'draw fibonacci');
 assert.equal(tasks.browseDrawings('find your boxes',p.env).receipt,null);
 for(const q of ['draw fibonacci','remove your boxes','what is Fibonacci?','open gold and draw key levels','list your drawings and remove all','do not show my Saturn drawings'])
  assert.equal(tasks.browseDrawings(q,p.env),null,q);
 assert.equal(p.layers.length,1);
});
