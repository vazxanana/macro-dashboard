import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

function fixture(){
 const p=historyPage();
 for(const bar of p.bars)Object.assign(bar,{open:50,close:50,high:51,low:49});
 for(const [index,high] of [[150,65],[158,60],[166,62],[174,64],[182,62]])p.bars[index].high=high;
 for(const [index,low] of [[153,35],[161,40],[169,38],[177,36],[185,38]])p.bars[index].low=low;
 const row=(side,index)=>({side,price:p.bars[index][side==='A'?'high':'low'],
  from:p.bars[index].time,confirmed:p.bars[index+2].time});
 const highs=[182,174,158].map(i=>row('A',i)),lows=[185,177,161].map(i=>row('V',i));
 return {...p,highs,lows};
}

for(const [phrase,kind] of [['mark A and V levels','avLevels'],['mark A levels','aLevels'],['mark V levels','vLevels']]){
 test(phrase+' keeps the three newest distinct confirmed pivots per side regardless of close',()=>{
  const {bars,highs,lows}=fixture(),closed=bars.slice(0,-1),before=structuredClone(closed);
  const rows=kind==='aLevels'?highs:kind==='vLevels'?lows:[...highs,...lows];
  assert.deepEqual(tasks.drawingGeometry(kind,closed,100),{from:Math.min(...rows.map(row=>row.from)),to:closed.at(-1).time,rows});
  assert.deepEqual(closed,before);
 });

 test(phrase+' paints one undoable layer without using the live candle to confirm pivots',async()=>{
  const p=fixture();
  Object.assign(p.bars[198],{high:80,low:20});
  const steps=tasks.directDrawing(phrase,p.env);
  assert.equal(steps?.length,1);
  assert.equal(steps[0].kind,kind);
  assert.equal(steps[0].count,100);
  const result=await tasks.run(steps,p.env);
  assert.ok(result.ok,result.text);
  assert.equal(p.layers.length,1);
  p.paint();
  const labels=p.ops.filter(([op])=>op==='fillText').map(([,label])=>label);
  const expected=kind==='aLevels'?p.highs:kind==='vLevels'?p.lows:[...p.highs,...p.lows];
  assert.deepEqual(labels,expected.map(row=>row.side));
  const starts=p.ops.filter(([op])=>op==='moveTo').map(([,x])=>x);
  assert.ok(!starts.includes(198));
  for(const row of expected)assert.ok(starts.includes((row.from-p.bars[0].time)/3600));
  const undo=tasks.drawingUndo(result,p.env);
  assert.ok(undo().ok);
  assert.equal(p.layers.length,0);
  assert.equal(undo().ok,false);
 });
}

test('equal wick extremes at either neighbour on either side do not qualify',()=>{
 for(const distance of [-2,-1,1,2]){
  const closed=fixture().bars.slice(0,30);
  for(const i of [10,10+distance])Object.assign(closed[i],{high:60,low:40});
  assert.equal(tasks.drawingGeometry('avLevels',closed,30),null);
 }
});

test('exactly two bars on both sides are required inside the requested closed window',()=>{
 const closed=fixture().bars.slice(0,30);
 closed[10].high=60;closed[11].low=40;closed[28].high=60;closed[29].low=40;
 assert.equal(tasks.drawingGeometry('avLevels',closed,20),null);
 Object.assign(closed[12],{high:65});
 Object.assign(closed[27],{low:35});
 assert.deepEqual(tasks.drawingGeometry('avLevels',closed,20).rows,[
  {side:'A',price:65,from:closed[12].time,confirmed:closed[14].time},
  {side:'V',price:35,from:closed[27].time,confirmed:closed[29].time}
 ]);
});

test('a later close through a confirmed wick does not change the historical A or V levels',()=>{
 const {bars,highs,lows}=fixture(),closed=bars.slice(0,-1);
 for(const close of [70,30]){
  Object.assign(closed.at(-1),{high:Math.max(51,close),low:Math.min(49,close),close});
  assert.deepEqual(tasks.drawingGeometry('avLevels',closed,100).rows,[...highs,...lows]);
 }
});
