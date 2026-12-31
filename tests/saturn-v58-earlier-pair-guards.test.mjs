import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='compare the last two supply retests over ten candles and trace both reversals';
const recover='use that pair',approve='approve drawing';
async function offered(){
 const p=historyPage(),original={},writes=[];
 p.layers.push(original);
 const scale=p.cx.chart.timeScale();
 scale.getVisibleLogicalRange=()=>({from:38,to:138});
 scale.setVisibleLogicalRange=r=>writes.push(r);
 const before=structuredClone(p.bars);
 const result=await p.ask(request);
 assert.equal(result.ok,false,result.text);
 assert.match(result.text,/earlier pair/i);
 assert.deepEqual(p.bars,before);
 function unchanged(){
  assert.deepEqual(writes,[]);
  assert.equal(p.layers.length,1);
  assert.equal(p.layers[0],original);
 }
 unchanged();
 return {...p,unchanged};
}
async function rejected(p){
 const plan=tasks.planContext(recover,p.env)||tasks.plan(recover);
 if(plan?.length){
  const result=await tasks.run(plan,p.env);
  assert.equal(result.ok,false,result.text);
 }
 p.unchanged();
 assert.equal((await p.ask(approve)).ok,false);
 p.unchanged();
}
test('an earlier pair suggestion cannot be approved directly',async()=>{
 const p=await offered();
 assert.equal((await p.ask(approve)).ok,false);
 p.unchanged();
});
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
 ['revised earlier retest',p=>p.bars[162].high++],
 ['revised earlier return',p=>p.bars[167].close=10],
 ['revised recent return',p=>p.bars[187].close=10],
 ['revised pending retest',p=>p.bars[194].high++],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['interrupted review',p=>p.ask('show a trade opportunity')],
 ['another task',p=>p.ask('list my drawings')],
 ['dismissal',p=>p.ask('no thanks')],
 ['cancellation',p=>p.ask('cancel')]
])test('no earlier reversal pair recovery after '+event,async()=>{
 const p=await offered();
 await change(p);
 p.unchanged();
 await rejected(p);
});

test('browse prior candidates and reject a delayed choice from another suggestion',async()=>{
 const p=await offered();
 const old=tasks.planContext(recover,p.env);
 const next=await p.ask('show another pair');
 assert.match(next.text,/newest 2 retests/i);
 assert.match((await p.ask('which retests did you skip')).text,/supply at .*00:13:20.*supply at .*12:13:20/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 p.unchanged();
 assert.match((await p.ask('previous pair')).text,/04:13:20.*12:13:20/);
 const preview=await p.ask(recover);
 assert.match(preview.text,/04:13:20.*12:13:20/);
 p.unchanged();
});
test('browsing keeps the initial review deadline',async()=>{
 const p=await offered();
 p.setNow(28000);
 await p.ask('next pair');
 assert.match((await p.ask(recover)).text,/within 3 seconds/);
 p.setNow(31000);
 assert.equal((await p.ask(approve)).ok,false);
 p.unchanged();
});
test('alternative explicitly announces a changed horizon and keeps both retests on the requested side',async()=>{
 const p=historyPage();
 const result=await p.ask('compare the last two demand retests over three candles and trace both reversals');
 assert.match(result.text,/earlier pair works over 19 candles/i);
 assert.match((await p.ask('why those two')).text,/closest available window.*19 candles/);
 const preview=await p.ask(recover);
 assert.match(preview.text,/Within 19 completed candles.*Historical demand.*Historical demand/);
 assert.doesNotMatch(preview.text,/Historical supply/);
 assert.equal(p.layers.length,0);
});
