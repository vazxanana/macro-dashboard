import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const approval='approve drawing',question='why that one';
async function preview(){
 const p=historyPage(),original={};
 p.bars[195].close=9;
 p.layers.push(original);
 const scale=p.cx.chart.timeScale(),writes=[];
 scale.getVisibleLogicalRange=()=>({from:38,to:138});
 scale.setVisibleLogicalRange=r=>writes.push(r);
 const trace=await p.ask('compare the last two supply retests and trace both reversals');
 assert.equal(trace.ok,true,trace.text);
 assert.match(trace.text,/approve drawing/i);
 function unchanged(){
  assert.equal(p.layers.length,1);
  assert.equal(p.layers[0],original);
  assert.deepEqual(writes,[]);
 }
 unchanged();
 return {...p,unchanged};
}
for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['backward clock',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['changed panel',p=>p.state.activeChart++],
 ['changed layout',p=>p.state.layout=2],
 ['changed timeframe',p=>p.state.frame='4h'],
 ['changed market',p=>p.state.market='xag'],
 ['unready chart',p=>p.state.ready=false],
 ['replaced chart',p=>p.env.drawingChart=()=>({...p.cx})],
 ['revised peak close',p=>p.bars[185].close=8],
 ['revised return',p=>p.bars[187].close=10],
 ['revised second path',p=>p.bars[195].close=10],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})]
])test('no stale explanation or subsequent approval after '+event,async()=>{
 const p=await preview();
 const state={...p.state},bars=structuredClone(p.bars),{drawingChart}=p.env,{replay}=p.cx;
 change(p);
 const result=await p.ask(question);
 assert.equal(result.ok,false,result.text);
 p.unchanged();
 // Returning to the original chart must not revive a rejected preview.
 Object.assign(p.state,state);
 p.bars.splice(0,p.bars.length,...bars);
 p.env.drawingChart=drawingChart;
 p.cx.replay=replay;
 p.setNow(1100);
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('a successful explanation does not reset the approval deadline',async()=>{
 const p=await preview();
 p.setNow(30999);
 const result=await p.ask(question);
 assert.equal(result.ok,true,result.text);
 p.unchanged();
 p.setNow(31000);
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('cancel preview after explanation clears approval',async()=>{
 const p=await preview();
 assert.equal((await p.ask(question)).ok,true);
 const cancel=await p.ask('cancel preview');
 assert.equal(cancel.ok,true,cancel.text);
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('an appended approval cannot execute from an explanation request',async()=>{
 const p=await preview();
 const q='why that one and approve drawing';
 const plan=tasks.planContext(q,p.env)||tasks.plan(q);
 if(plan?.length){
  assert.ok(!plan.some(s=>s.kind==='approve'));
  await tasks.run(plan,p.env);
 }
 p.unchanged();
});
