import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const rsi='add RSI 21 then draw Fibonacci';
const ema='draw trade idea then plot fibonacci and add EMA 20';
const undo='undo Saturn drawing';
function chart(){
 const p=historyPage();
 p.state.market='nq';p.state.frame='1m';
 p.bars.forEach((bar,i)=>bar.time=1700000000+i*60);
 p.cx.chart.timeScale().timeToCoordinate=t=>(t-1700000000)/60;
 const manual={},baseline={t:'sma',n:30};
 p.layers.push(manual);
 const rows=[baseline],calls=[];
 p.env.withStudies=(list,state,attach)=>{
  calls.push({list,state});
  if(p.reject)return {ok:false};
  const start=rows.length;
  rows.push(...list);
  let committed=false;
  try{
   p.beforeAttach?.();
   committed=attach()===true;
  }finally{
   if(!committed)rows.splice(start);
  }
  if(!committed)return {ok:false};
  return {ok:true,undo(detach){
   if(p.blockUndo||rows.length!==start+list.length)return false;
   const result=detach();
   if(result!==false)rows.splice(start);
   return result;
  }};
 };
 p.steps=q=>tasks.directDrawing(q,p.env);
 p.run=q=>{
  const steps=p.steps(q);
  assert.ok(steps?.length,'Missing direct drawing route for '+q);
  return tasks.run(steps,p.env);
 };
 p.checkClean=()=>{
  assert.deepEqual(p.layers,[manual]);
  assert.deepEqual(rows,[baseline]);
 };
 return Object.assign(p,{rows,calls});
}
for(const [command,t,n] of [[rsi,'rsi',21],[ema,'ema',20]]){
 for(const via of ['receipt','command']){
  test(command+' attaches both tools and reverses both via '+via,async()=>{
   const p=chart();
   const result=await p.run(command);
   assert.equal(result.ok,true,result.text);
   assert.equal(p.calls.length,1);
   assert.deepEqual(p.rows.slice(1).map(row=>[row.t,row.n]),[[t,n]]);
   assert.equal(p.layers.length,2);
   p.paint();
   const labels=p.ops.filter(([op])=>op==='fillText').map(([,text])=>text);
   assert.ok(labels.includes('61.8%'));
   assert.equal(labels.includes('Retest'),command===ema);
   const remove=tasks.drawingUndo(result,p.env);
   assert.equal(typeof remove,'function');
   const outcome=via==='receipt'?await remove():await p.run(undo);
   assert.ok(outcome.ok,outcome.text);
   p.checkClean();
   assert.equal((await remove()).ok,false);
   p.checkClean();
  });
 }
}
test('a stale chart never enters the study transaction',async()=>{
 for(const f of [p=>p.state.activeChart=2,p=>p.state.market='xau',p=>p.state.frame='15m',p=>p.setNow(100000)]){
  const p=chart(),steps=p.steps(ema);
  assert.ok(steps);f(p);
  const result=await tasks.run(steps,p.env);
  assert.equal(result.ok,false,result.text);
  assert.equal(p.calls.length,0);p.checkClean();
 }
});
test('failed study setup never attaches a drawing',async()=>{
 const p=chart();p.reject=true;
 const result=await p.run(rsi);
 assert.equal(result.ok,false,result.text);
 assert.equal(p.calls.length,1);
 assert.equal(tasks.drawingUndo(result,p.env),undefined);
 p.checkClean();
});
test('failed attachment rolls back the added study and never owns a manual layer',async()=>{
 const p=chart();
 p.cx.series.attachPrimitive=()=>{throw Error('chart unavailable');};
 const result=await p.run(ema);
 assert.equal(result.ok,false,result.text);
 assert.equal(p.calls.length,1);
 p.checkClean();
});
test('selection drift before the drawing attaches rolls back the pending study',async()=>{
 const p=chart();p.beforeAttach=()=>{p.state.activeChart=2;};
 const result=await p.run(ema);
 assert.equal(result.ok,false,result.text);assert.equal(p.calls.length,1);
 p.checkClean();
});
for(const via of ['receipt','command'])test('guarded '+via+' undo never detaches just one part',async()=>{
 const p=chart(),result=await p.run(rsi);
 assert.ok(result.ok,result.text);
 const remove=via==='receipt'?tasks.drawingUndo(result,p.env):()=>p.run(undo);
 const layer=p.layers[1],study=p.rows[1];
 p.blockUndo=true;
 assert.equal((await remove()).ok,false);
 assert.equal(p.layers[1],layer);assert.equal(p.rows[1],study);
 p.blockUndo=false;
 assert.ok((await remove()).ok);
 p.checkClean();
});

test('negations and unrelated workspace actions never start a partial study batch',()=>{
 const p=chart();
 for(const text of ['do not '+rsi,rsi+' and sell gold',ema+' then place an order','why did you '+rsi+'?',ema+' and clear the chart']){
  assert.equal(p.steps(text),undefined,text);
 }
 assert.equal(p.calls.length,0);
 p.checkClean();
});

for(const text of ['clear Saturn drawings then add RSI 21','undo Saturn drawing then add EMA 20',
 'please clear your marks and apply SMA 30','undo the last drawing, put RSI 14 on this chart']){
 test('a study suffix never triggers a standalone removal in '+text,async()=>{
  const p=chart();
  const result=await p.run('draw a rectangle');
  assert.ok(result.ok,result.text);
  assert.equal(p.layers.length,2);
  assert.equal(p.steps(text),undefined);
  assert.equal(p.calls.length,0);
  assert.equal(p.layers.length,2);
 });
}
