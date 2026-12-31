import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='compare the last two supply retests over three candles and trace both reversals';
const recover='use that window',approve='approve drawing';
async function offered(){
 const p=historyPage(),original={},writes=[];
 p.bars[195].close=9;
 p.layers.push(original);
 const scale=p.cx.chart.timeScale();
 scale.getVisibleLogicalRange=()=>({from:38,to:138});
 scale.setVisibleLogicalRange=r=>writes.push(r);
 const result=await p.ask(request);
 assert.equal(result.ok,false,result.text);
 assert.match(result.text,/5[- ]candles?/i);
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
test('a window suggestion cannot be approved directly',async()=>{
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
 ['revised peak close',p=>p.bars[185].close=8],
 ['revised return',p=>p.bars[187].close=10],
 ['revised second path',p=>p.bars[195].close=10],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['interrupted review',p=>p.ask('show a trade opportunity')],
 ['another task',p=>p.ask('list my drawings')],
 ['dismissal',p=>p.ask('no thanks')]
])test('no reversal window recovery after '+event,async()=>{
 const p=await offered();
 await change(p);
 p.unchanged();
 await rejected(p);
});
