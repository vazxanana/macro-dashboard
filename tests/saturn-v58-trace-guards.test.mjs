import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const approval='approve drawing';
async function preview(){
 const p=historyPage();
 p.bars[195].close=9;
 const scale=p.cx.chart.timeScale();
 scale.getVisibleLogicalRange=()=>({from:38,to:138});
 const writes=[];
 scale.setVisibleLogicalRange=r=>writes.push(r);
 for(const q of ['highlight the previous two supply retests',approval,'compare markers one and two after five candles','which retest moved farther before reversing']){
  const result=await p.ask(q);
  assert.equal(result.ok,true,result.text);
 }
 assert.equal(p.layers.length,1);
 const original=p.layers[0];
 const trace=await p.ask('trace the reversal');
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
 ['revised marker',p=>p.bars[194].high++],
 ['revised second path',p=>p.bars[195].close=10],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['interrupted review',p=>p.ask('show a trade opportunity')],
 ['another task',p=>p.ask('list my drawings')],
 ['new marker comparison',p=>p.ask('compare markers one and two after one candle')]
])test('reversal trace refuses approval and preserves the original layer after '+event,async()=>{
 const p=await preview();
 await change(p);
 p.unchanged();
 const result=await p.ask(approval);
 assert.equal(result.ok,false,result.text);
 p.unchanged();
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('a live tick leaves a one-use reversal preview intact and undo preserves original markers',async()=>{
 const p=await preview();
 Object.assign(p.bars.at(-1),{high:1e6,close:1e6});
 const result=await p.ask(approval);
 assert.equal(result.ok,true,result.text);
 assert.equal(p.layers.length,2);
 assert.equal((await p.ask(approval)).ok,false);
 assert.equal(p.layers.length,2);
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 p.unchanged();
});
