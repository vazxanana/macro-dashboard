import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function pair(){
 const p=historyPage();
 let view={from:38,to:138};
 const scale=p.cx.chart.timeScale();
 p.writes=[];
 p.view=scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=range=>{view={...range};p.writes.push(view);};
 p.pan=()=>{view={from:59,to:159};};
 p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
 assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 return p;
}
async function prompt(){
 const p=await pair();
 const result=await p.ask('zoom to marker too');
 assert.match(result.text,/marker 2/i);
 assert.deepEqual(p.writes,[]);
 return p;
}
async function noZoom(p,plan){
 const before=p.view(),writes=p.writes.length;
 if(plan?.length){
  const result=await tasks.run(plan,p.env);
  assert.equal(result.ok,false,result.text);
 }
 assert.equal(p.writes.length,writes);
 assert.deepEqual(p.view(),before);
 assert.equal(p.layers.length,1);
}
for(const [event,change] of [
 ['manual pan',p=>p.pan()],
 ['expiry',p=>p.setNow(31000)],
 ['backward clock',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['changed panel',p=>p.state.activeChart++],
 ['changed timeframe',p=>p.state.frame='4h'],
 ['changed marker',p=>p.bars[194].high++],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['interrupted review',p=>p.ask('show a trade opportunity')],
 ['another task',p=>p.ask('list my drawings')],
 ['cancellation',p=>p.ask('cancel')],
 ['declining',p=>p.ask('no')]
])test('marker confirmation does not zoom after '+event,async()=>{
 const p=await prompt();
 await change(p);
 assert.deepEqual(p.writes,[]);
 await noZoom(p,p.plan('yes'));
});
test('a consumed yes plan cannot zoom again',async()=>{
 const p=await prompt();
 const plan=p.plan('yes');
 assert.ok(plan?.length);
 assert.equal((await tasks.run(plan,p.env)).ok,true);
 assert.equal(p.writes.length,1);
 await noZoom(p,plan);
});
test('marker tree cannot select a nonexistent third marker or fall back to marker two',async()=>{
 const p=await pair();
 await noZoom(p,p.plan('zoom to marker tree'));
 await noZoom(p,p.plan('yes'));
 assert.deepEqual(p.writes,[]);
});

test('the other one corrects a tentative choice in a pair',async()=>{
 const p=await prompt();
 assert.equal((await p.ask('no, the other one')).ok,true);
 assert.deepEqual(p.writes,[{from:175,to:189}]);
});
for(const [sound,n] of [['tree',3],['fore',4]]){
 test('ambiguous other marker cannot confirm the rejected marker '+n,async()=>{
  const p=historyPage(),scale=p.cx.chart.timeScale(),writes=[];
  scale.getVisibleLogicalRange=()=>({from:20,to:90});
  scale.setVisibleLogicalRange=v=>writes.push(v);
  await p.ask('highlight the previous four retests');
  await p.ask('approve drawing');
  assert.match((await p.ask('focus on marker '+sound)).text,new RegExp('marker '+n));
  assert.match((await p.ask('the other one')).text,/4 markers/);
  const plan=tasks.planContext('yes',p.env)||tasks.plan('yes');
  if(plan?.length)await tasks.run(plan,p.env);
  assert.deepEqual(writes,[]);
 });
}
test('explain the actual comparison interval before accepting',async()=>{
 const p=await prompt();
 const detail=await p.ask('what happened there');
 assert.match(detail.text,/After 5 completed candles.*chart time.*10 to 10.*Did you mean marker 2/);
 assert.deepEqual(p.writes,[]);
 await p.ask('yes');
 assert.deepEqual(p.writes,[{from:187,to:200}]);
});

test('choose explicitly after the other one is ambiguous',async()=>{
 const p=historyPage(),scale=p.cx.chart.timeScale(),writes=[];
 let view={from:20,to:90};
 scale.getVisibleLogicalRange=()=>view;
 scale.setVisibleLogicalRange=v=>{view=v;writes.push(v);};
 await p.ask('highlight the previous four retests');
 await p.ask('approve drawing');
 await p.ask('focus on marker tree');
 await p.ask('the other one');
 assert.deepEqual(writes,[]);
 assert.match((await p.ask('marker two')).text,/Focused on marker 2/);
 assert.equal(writes.length,1);
});
