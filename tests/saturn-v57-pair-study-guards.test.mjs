import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const compare='compare markers one and two after one candle';
const zoom='zoom to the bigger move';
async function studied(){
 const p=historyPage();
 let view={from:38,to:138};
 const scale=p.cx.chart.timeScale();
 p.writes=[];
 p.view=scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=range=>{view={...range};p.writes.push(view);};
 p.pan=()=>{view={from:59,to:159};};
 assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 const result=await p.ask(compare);
 assert.equal(result.ok,true,result.text);
 assert.deepEqual(p.writes,[]);
 return p;
}
async function blocked(p,q){
 const before=p.view(),layer=p.layers[0];
 const plan=tasks.planContext(q,p.env)||tasks.plan(q);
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
 ['changed marker',p=>p.bars[194].high++],
 ['changed outcome',p=>p.bars[183].close=9],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['interrupted review',p=>p.ask('show a trade opportunity')],
 ['another task',p=>p.ask('list my drawings')],
 ['manual pan',p=>p.pan()]
])test('no zoom to bigger move after '+event,async()=>{
 const p=await studied();
 await change(p);
 await blocked(p,zoom);
});
for(const q of [
 'compare markers one and one after one candle',
 'compare markers one and three after one candle',
 'compare markers one and two after 51 candles'
])test('invalid request cannot reuse a previous result — '+q,async()=>{
 const p=await studied();
 await blocked(p,q);
 await blocked(p,zoom);
});
test('a pending ten-candle window prevents jumping to a previous winner',async()=>{
 const p=await studied();
 const result=await p.ask('compare markers one and two after ten candles');
 assert.match(result.text,/pending|need|not enough|incomplete|only|wait/i);
 await blocked(p,zoom);
});
