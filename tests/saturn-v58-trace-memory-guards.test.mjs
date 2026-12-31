import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='compare the last two supply retests and trace both reversals';
const save='remember this reversal setup',run='run my saved reversal setup';
const forget='forget my saved reversal setup',approve='approve drawing';
function page(){
 const p=historyPage();
 p.bars[195].close=9;
 return p;
}
async function approved(){
 const p=page();
 for(const q of [request,approve]){
  const result=await p.ask(q);
  assert.equal(result.ok,true,result.text);
 }
 assert.equal(p.layers.length,1);
 return p;
}
async function saved(){
 const p=await approved();
 const result=await p.ask(save);
 assert.equal(result.ok,true,result.text);
 assert.equal(p.layers.length,1);
 return p;
}
async function unavailable(p){
 const before=[...p.layers];
 const result=await p.ask(run);
 assert.equal(result.ok,false,result.text);
 assert.equal((await p.ask(approve)).ok,false);
 assert.deepEqual(p.layers,before);
}
for(const state of ['no review','unapproved preview','approved markers only']){
 test('reversal memory refuses '+state,async()=>{
  const p=page();
  if(state==='unapproved preview')assert.equal((await p.ask(request)).ok,true);
  if(state==='approved markers only'){
   assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
   assert.equal((await p.ask(approve)).ok,true);
  }
  const result=await p.ask(save);
  assert.equal(result.ok,false,result.text);
  await unavailable(p);
 });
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
])test('no reversal setup saved after '+event,async()=>{
 const p=await approved(),original=p.layers[0];
 const state={...p.state},bars=structuredClone(p.bars),{drawingChart}=p.env,{replay}=p.cx;
 change(p);
 const result=await p.ask(save);
 assert.equal(result.ok,false,result.text);
 Object.assign(p.state,state);
 p.bars.splice(0,p.bars.length,...bars);
 p.env.drawingChart=drawingChart;
 p.cx.replay=replay;
 p.setNow(1100);
 await unavailable(p);
 assert.equal(p.layers[0],original);
});
test('a queued run cannot recover a forgotten reversal setup',async()=>{
 const p=await saved(),original=p.layers[0];
 const plan=tasks.planContext(run,p.env)||tasks.plan(run);
 assert.ok(plan?.length);
 assert.equal((await p.ask(forget)).ok,true);
 assert.equal((await tasks.run(plan,p.env)).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 await unavailable(p);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],original);
});
test('reversal memory is isolated and cleared on page cleanup',async()=>{
 const p=await saved();
 await unavailable(page());
 tasks.clearDrawings(p.env);
 assert.equal(p.layers.length,0);
 await unavailable(p);
});
