import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function tied(){
 const p=historyPage();
 let range={from:38,to:138};
 p.writes=[];
 p.scale=p.cx.chart.timeScale();
 p.scale.getVisibleLogicalRange=()=>({...range});
 p.scale.setVisibleLogicalRange=view=>{p.writes.push(view);range={...view};};
 p.pan=()=>{range={from:63,to:163};};
 assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 const reply=await p.ask('zoom to the retest with the biggest move after five candles');
 assert.match(reply.text,/tie|equal|choose|which marker/i);
 assert.deepEqual(p.writes,[]);
 return p;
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
 ['revised retest',p=>p.bars[182].high++],
 ['revised outcome',p=>p.bars[199].close=9],
 ['new completed candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['manual pan',p=>p.pan()],
 ['interrupted by unrelated chart request',p=>p.ask('list my drawings')],
 ['new review',p=>p.ask('show a trade opportunity')]
])test('no delayed marker zoom after '+event,async()=>{
 const p=await tied(),layer=p.layers[0];
 await change(p);
 const before=p.scale.getVisibleLogicalRange();
 const q='marker two',plan=tasks.planContext(q,p.env)||tasks.plan(q);
 if(plan?.length){
  const result=await tasks.run(plan,p.env);
  assert.equal(result.ok,false,result.text);
 }
 assert.deepEqual(p.writes,[]);
 assert.deepEqual(p.scale.getVisibleLogicalRange(),before);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],layer);
});

test('cancel zoom invalidates even a previously parsed marker reply',async()=>{
 const p=await tied(),plan=tasks.planContext('marker two',p.env);
 assert.ok(plan?.length);
 assert.match((await p.ask('cancel zoom')).text,/cancelled/i);
 assert.equal((await tasks.run(plan,p.env)).ok,false);
 assert.deepEqual(p.writes,[]);
});
test('correct a marker number without repeating the comparison',async()=>{
 const p=await tied();
 assert.equal((await p.ask('marker three')).ok,false);
 assert.deepEqual(p.writes,[]);
 assert.equal((await p.ask('marker two')).ok,true);
 assert.deepEqual(p.writes,[{from:187,to:200}]);
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(p.scale.getVisibleLogicalRange(),{from:38,to:138});
});
test('failed ranked zoom keeps the previously inspected retest',async()=>{
 const p=await tied();
 await p.ask('inspect marker two');
 p.scale.setVisibleLogicalRange=()=>{};
 assert.equal((await p.ask('focus on the one with the biggest move after one candle')).ok,false);
 assert.match((await p.ask('why did it qualify')).text,/high 13/i);
 assert.deepEqual(p.writes,[]);
});
