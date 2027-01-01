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

const box={drawing:'draw a blue box'},fib={drawing:'draw purple fibonacci'};
const choices=[{t:'ema',name:'EMA 20'},{t:'rsi',name:'RSI 14'}];

test('colour stays attached to the correct drawing across chart navigation and batches',()=>{
 assert.deepEqual(tasks.chartMarkupIntent('open Gold 1h and draw a blue box'),{market:'xau',frame:'1h',...box});
 const q='draw a blue box and a purple Fibonacci';
 assert.deepEqual(tasks.chartBatchIntent(q),{market:null,frame:null,steps:[box,fib]});
 assert.deepEqual(tasks.chartBatchIntent('open Gold 1h and '+q),{market:'xau',frame:'1h',steps:[box,fib]});
});

test('coloured drawings stay in order among study changes',()=>{
 const q='draw purple Fibonacci then hide RSI then draw a blue box then change EMA to 30';
 assert.deepEqual(tasks.chartOrderedStudyDrawings(q,choices),[
  fib,{changes:[{index:1,action:'hide'}]},box,{changes:[{index:0,action:'edit',inputs:[{field:'length',value:30}]}]}
 ]);
});

test('coloured drawings paint immediately and each undo removes only its own layer',async()=>{
 const p=historyPage();
 const first=await run(p,box.drawing);
 assert.ok(first.ok,first.text);
 const original=p.layers[0],painted=paint(original);
 assert.deepEqual(painted.strokes,['#2563eb']);
 const second=await run(p,fib.drawing);
 assert.ok(second.ok,second.text);
 assert.equal(p.layers.length,2);
 const other=p.layers[1];
 assert.ok(paint(other).strokes.every(c=>c==='#9333ea'));
 assert.deepEqual(paint(original),painted);
 const undo=tasks.drawingUndo(first,p.env);
 assert.ok(undo().ok);
 assert.deepEqual(p.layers,[other]);
 assert.equal(undo().ok,false);
 assert.ok(tasks.drawingUndo(second,p.env)().ok);
 assert.equal(p.layers.length,0);
});

test('one colour applies to both sides of combined supply and demand',async()=>{
 const p=historyPage();
 const result=await run(p,'draw blue supply and demand');
 assert.ok(result.ok,result.text);
 assert.equal(p.layers.length,1);
 assert.deepEqual(paint(p.layers[0]).strokes,['#2563eb','#2563eb']);
 assert.ok(tasks.drawingUndo(result,p.env)().ok);
 assert.equal(p.layers.length,0);
});

test('unsupported colours and mixed or negated commands never become partial drawing plans',()=>{
 const p=historyPage();
 for(const q of ['draw a turquoise box','draw a red blue box','do not draw a blue box',
  'draw a blue box then buy gold','draw a blue box and a turquoise Fibonacci']){
  assert.ok(!tasks.directDrawing(q,p.env),q);
  assert.equal(tasks.chartBatchIntent(q),null,q);
  assert.equal(tasks.chartOrderedStudyDrawings(q,choices),null,q);
 }
 assert.deepEqual(p.layers,[]);
});

test('a second drawing after then can omit the verb and keep its own colour',()=>{
 const result=tasks.chartBatchIntent('draw a blue box, then a green trend line');
 assert.deepEqual(result?.steps,[box,{drawing:'draw a green trend line'}]);
 assert.deepEqual(tasks.chartBatchIntent('draw an orange box and then a gray Fibonacci')?.steps,
  [{drawing:'draw an orange box'},{drawing:'draw grey fibonacci'}]);
 assert.equal(tasks.chartBatchIntent('draw an orange box and a blue box'),null);
 assert.equal(tasks.chartBatchIntent('draw a blue box then cancel my orders'),null);
});
