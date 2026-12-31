import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const question='which retest moved farther before reversing';
const zoom='zoom to the peak';
async function studied(){
 const p=historyPage();
 p.bars[195].close=9;
 let view={from:38,to:138};
 const scale=p.cx.chart.timeScale();
 p.writes=[];
 p.view=scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=range=>{view={...range};p.writes.push(view);};
 p.pan=()=>{view={from:59,to:159};};
 for(const q of ['highlight the previous two supply retests','approve drawing','compare markers one and two after five candles',question]){
  const r=await p.ask(q);
  assert.equal(r.ok,true,r.text);
 }
 assert.equal(p.layers.length,1);
 assert.deepEqual(p.writes,[]);
 return p;
}
async function blocked(p,plan=tasks.planContext(zoom,p.env)||tasks.plan(zoom)){
 const before=p.view(),layer=p.layers[0];
 if(plan?.length){
  const result=await tasks.run(plan,p.env);
  assert.equal(result.ok,false,result.text);
 }
 assert.deepEqual(p.writes,[]);
 assert.deepEqual(p.view(),before);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],layer);
}
for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['backward clock',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['changed panel',p=>p.state.activeChart++],
 ['changed timeframe',p=>p.state.frame='4h'],
 ['changed market',p=>p.state.market='xag'],
 ['unready chart',p=>p.state.ready=false],
 ['replaced chart',p=>p.env.drawingChart=()=>({...p.cx})],
 ['revised peak close',p=>p.bars[185].close=8],
 ['revised marker',p=>p.bars[194].high++],
 ['revised second path',p=>p.bars[195].close=10],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['interrupted review',p=>p.ask('show a trade opportunity')],
 ['another task',p=>p.ask('list my drawings')],
 ['manual pan',p=>p.pan()]
])test('no reversal peak zoom after '+event,async()=>{
 const p=await studied();
 await change(p);
 await blocked(p);
});
test('a later pending horizon cannot reuse the previous reversal peak',async()=>{
 const p=await studied();
 assert.match((await p.ask('what about after ten candles')).text,/pending/i);
 await blocked(p);
});
test('a planned peak zoom rechecks the chart after a manual pan',async()=>{
 const p=await studied();
 const plan=tasks.planContext(zoom,p.env);
 assert.ok(plan?.length);
 p.pan();
 await blocked(p,plan);
});
test('a live tick does not displace the completed reversal peak',async()=>{
 const p=await studied();
 Object.assign(p.bars.at(-1),{high:1e6,close:1e6});
 const r=await p.ask(zoom);
 assert.equal(r.ok,true,r.text);
 assert.equal(p.writes.length,1);
 const {from,to}=p.view();
 assert.equal((from+to)/2,185);
});

test('inspect peak and return then restore the original chart',async()=>{
 const p=await studied();
 assert.match((await p.ask('how did you measure that')).text,/first close.*wick.*exclude/i);
 assert.match((await p.ask(zoom)).text,/peak for marker 1, candle 3 at 5/);
 assert.match((await p.ask('describe that candle')).text,/Open 8, high 10, low 5, close 9/);
 assert.match((await p.ask('zoom to the return')).text,/return for marker 1, candle 5 at 11/);
 assert.match((await p.ask('what happened on that candle')).text,/Open 10, high 11, low 9, close 11/);
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(p.writes,[{from:178,to:192},{from:180,to:194},{from:38,to:138}]);
});
test('switch ranking from distance to return speed and override the selected marker',async()=>{
 const p=await studied();
 assert.match((await p.ask('which one returned first')).text,/Marker 2 returned first, on candle 2/);
 assert.match((await p.ask(zoom)).text,/peak for marker 2, candle 1 at 9/);
 assert.match((await p.ask("zoom to marker one's return")).text,/return for marker 1, candle 5/);
 assert.match((await p.ask(zoom)).text,/peak for marker 1, candle 3/);
});
test('shortening the window clears the prior winner',async()=>{
 const p=await studied();
 assert.match((await p.ask('what about after three candles')).text,/no closing return/);
 await blocked(p);
});
