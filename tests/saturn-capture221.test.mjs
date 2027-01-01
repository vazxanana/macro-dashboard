import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

import {historyPage} from './helpers/setupHistory55.mjs';

const capture=(q,intent)=>tasks.completedRoutineCommand(q,intent);
const batch=q=>tasks.chartBatchIntent(q,{nativeEdits:true});
const mixed='add EMA 20 and RSI 14 then draw purple Fibonacci then draw a blue box';
const destination='open Gold 1h and ';

function roundTrip(query,intent,expected){
 assert.ok(intent,query);
 const command=capture(query,intent);
 assert.equal(command,expected);
 const replay=tasks.chartRoutineIntent(command);
 assert.deepEqual(replay,{market:null,frame:null,steps:intent.steps||[{drawing:intent.drawing}]});
}

test('capturing a completed current-chart routine preserves spelling, input values, colours and order',()=>{
 roundTrip('  '+mixed+'  ',batch(mixed),mixed);
 const pair='draw a blue box and a purple Fibonacci';
 roundTrip(pair,batch(pair),pair);
 roundTrip('draw a box',{drawing:'draw a box'},'draw a box');
});

test('navigation is stripped from verified batches and single drawings before replay',()=>{
 for(const command of ['add EMA 20 and RSI 14','draw a blue box and a purple Fibonacci']){
  const query=destination+command;
  roundTrip(query,batch(query),command);
 }
 const single=destination+'draw a blue box';
 roundTrip(single,tasks.chartMarkupIntent(single),'draw a blue box');
});

test('missing, reordered, changed or extra operations cannot stand in for the completed plan',()=>{
 for(const mutate of [
  steps=>steps.pop(),
  steps=>steps.reverse(),
  steps=>{steps[0].indicators[1].n=21;},
  steps=>{steps[1].drawing='draw red fibonacci';},
  steps=>steps.push({drawing:'draw a trend line'}),
  steps=>steps.push({script:'Alpha'})
 ]){
  const intent=batch(mixed);
  mutate(intent.steps);
  assert.equal(capture(mixed,intent),null);
 }
 assert.equal(capture('draw a box',{drawing:'draw fibonacci'}),null);
 const query=destination+'add EMA 20 and RSI 14',original=batch(query);
 assert.equal(capture(query,{...original,market:'nq'}),null);
 assert.equal(capture(query,{...original,frame:'5m'}),null);
});

test('unverified prefixes, scripts, destructive actions and incomplete instructions cannot be saved',()=>{
 const plain={drawing:'draw a blue box'};
 for(const query of ['buy gold then draw a blue box','load my saved script then draw a blue box',
  'draw a blue box then place a trade','draw a blue box then cancel all orders','do not draw a blue box',
  'delete all drawings and draw a blue box','draw a blue box and','open unknown-market and draw a blue box'])
  assert.equal(capture(query,plain),null,query);
 assert.equal(capture('add my saved script Alpha',{steps:[{script:'Alpha'}]}),null);
 for(const intent of [null,{}, {steps:[]}, {steps:[{trade:'buy'}]}])
  assert.equal(capture(mixed,intent),null);
});

test('only an original drawing still visible on its chart can be captured',async()=>{
 const p=historyPage(),{env}=p;
 const receipt=await tasks.run(tasks.directDrawing('draw a blue box',env),env);
 assert.ok(receipt.ok,receipt.text);
 assert.equal(tasks.routineDrawingCurrent(receipt,env),true);
 assert.equal(tasks.routineDrawingCurrent({...receipt},env),false);
 assert.equal(tasks.routineDrawingCurrent(receipt,{...env}),false);
 p.cx.visible=()=>false;
 assert.equal(tasks.routineDrawingCurrent(receipt,env),false);
 p.cx.visible=()=>true;
 p.state.activeChart=2;
 assert.equal(tasks.routineDrawingCurrent(receipt,env),false);
 p.state.activeChart=1;
 assert.ok(tasks.drawingUndo(receipt,env)().ok);
 assert.equal(tasks.routineDrawingCurrent(receipt,env),false);
});
