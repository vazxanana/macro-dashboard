import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';

const drawing='mark a and v levels';
const prior=Object.freeze({market:null,frame:'4h',drawing,filter:'intact'});

test('a filter can precede the A and V request or follow it as a separate clause',()=>{
 assert.deepEqual(api.swingChartRequest('go H4 and mark only intact A and V levels'),prior);
 assert.deepEqual(api.swingChartRequest('go H4 and mark A and V levels then show only broken levels'),
  {...prior,filter:'broken'});
});

test('closest and swept filters preserve the requested market, side and candle count',()=>{
 assert.deepEqual(api.swingChartRequest('mark the closest A and V levels on gold'),
  {market:'xau',frame:null,drawing,filter:'nearest'});
 assert.deepEqual(api.swingChartRequest('mark only swept V levels over 60 candles'),
  {market:null,frame:null,drawing:'mark v levels over the last 60 candles',filter:'swept'});
});

test('a follow-up market reuses the filter and timeframe without altering the prior request',()=>{
 assert.deepEqual(api.swingRetarget('gold',prior),{...prior,market:'xau'});
 assert.deepEqual(api.swingChartRequest('go H4 and mark A and V levels'),{market:null,frame:'4h',drawing});
});

test('invalid filters, candle counts, ambiguous markets and mixed actions are rejected',()=>{
 for(const q of ['mark only unknown A and V levels','mark only swept V levels over zero candles',
  'mark only intact A and V levels over 301 bars','mark only intact and broken A and V levels',
  'mark the closest A and V levels on gold and NQ','do not mark only broken A and V levels',
  'go H4 and mark A and V levels then show only broken levels then buy gold',
  'mark only swept V levels and cancel orders','go H4 and mark A and V levels then show only'])
  assert.equal(api.swingChartRequest(q),null,q);
 for(const q of ['gold and NQ','gold then place a trade','now H1 and clear all drawings'])
  assert.equal(api.swingRetarget(q,prior),null,q);
});

import {historyPage} from './helpers/setupHistory55.mjs';
async function draw(filter){
 const p=historyPage();
 const steps=api.directDrawing(drawing,p.env,filter);
 const receipt=await api.run(steps,p.env);
 const visible=()=>{p.ops.length=0;p.paint();return p.ops.filter(([op])=>op==='fillText').length;};
 return {p,receipt,visible};
}
test('first paint uses the subset and restoration keeps the original drawing and undo',async()=>{
 const {p,receipt,visible}=await draw('nearest');
 assert.equal(receipt.ok,true);
 assert.equal(visible(),2);
 assert.equal(api.swingActiveRule(receipt,p.env),'nearest');
 const layer=p.layers[0];
 const undo=api.drawingUndo(receipt,p.env);
 api.swingReadback('show them all again',receipt,p.env);
 assert.equal(api.swingActiveRule(receipt,p.env),null);
 assert.equal(visible(),4);
 assert.deepEqual(p.layers,[layer]);
 assert.ok(undo().ok);
 assert.equal(p.layers.length,0);
});
test('no matching levels means no attachment',async()=>{
 const {p,receipt}=await draw('broken');
 assert.equal(receipt.ok,false);
 assert.match(receipt.text,/nothing drawn/i);
 assert.equal(p.layers.length,0);
});
test('all-matching filters can still be cleared and never follow another account',async()=>{
 const {p,receipt,visible}=await draw('intact');
 assert.equal(visible(),4);
 assert.equal(api.swingActiveRule(receipt,p.env),'intact');
 assert.ok(api.swingFiltered(receipt,p.env));
 p.env.alertUserReady=()=>false;
 assert.equal(api.swingActiveRule(receipt,p.env),null);
 assert.equal(api.swingFiltered(receipt,p.env),false);
});
