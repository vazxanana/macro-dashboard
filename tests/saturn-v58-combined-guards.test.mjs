import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const approval='approve drawing';
const combined='compare the last two supply retests and trace both reversals';
function page(){
 const p=historyPage(),original={};
 p.layers.push(original);
 const scale=p.cx.chart.timeScale(),writes=[];
 scale.getVisibleLogicalRange=()=>({from:38,to:138});
 scale.setVisibleLogicalRange=r=>writes.push(r);
 function unchanged(){
  assert.equal(p.layers.length,1);
  assert.equal(p.layers[0],original);
  assert.deepEqual(writes,[]);
 }
 return {...p,unchanged};
}
async function preview(){
 const p=page();
 p.bars[195].close=9;
 const trace=await p.ask(combined);
 assert.equal(trace.ok,true,trace.text);
 assert.match(trace.text,/approve drawing/i);
 p.unchanged();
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
 ['revised peak close',p=>p.bars[185].close=8],
 ['revised return',p=>p.bars[187].close=10],
 ['revised marker',p=>p.bars[194].high++],
 ['revised second path',p=>p.bars[195].close=10],
 ['revised history',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['interrupted review',p=>p.ask('show a trade opportunity')],
 ['another task',p=>p.ask('list my drawings')],
 ['rejected attachment',p=>p.cx.series.attachPrimitive=()=>{throw Error('rejected');}]
])test('no partial reversal pair after '+event,async()=>{
 const p=await preview();
 await change(p);
 p.unchanged();
 const result=await p.ask(approval);
 assert.equal(result.ok,false,result.text);
 p.unchanged();
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('a lone completed reversal does not create an approvable partial pair',async()=>{
 const p=page();
 const result=await p.ask(combined);
 assert.equal(result.ok,false,result.text);
 p.unchanged();
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('oversized observation window invalidates an earlier valid preview',async()=>{
 const p=await preview();
 const result=await p.ask('compare the last two supply retests over 51 candles and trace both reversals');
 assert.equal(result.ok,false,result.text);
 p.unchanged();
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});

test('change the trace selection and retain the original approval deadline',async()=>{
 const p=await preview();
 p.setNow(28000);
 const changed=await p.ask('trace the larger reversal instead');
 assert.match(changed.text,/Trace marker 1\. Say .*within 3 seconds/);
 p.setNow(31000);
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('resolve a distance tie without repeating the side and interval',async()=>{
 const p=page();
 Object.assign(p.bars[195],{close:9,low:4});
 const tie=await p.ask('compare the last two supply retests and trace the larger reversal');
 assert.equal(tie.ok,false);
 assert.match(tie.text,/same distance/);
 p.unchanged();
 const retry=await p.ask('trace both reversals');
 assert.match(retry.text,/Trace both reversals\. Say/);
 assert.equal((await p.ask(approval)).ok,true);
 assert.equal(p.layers.length,2);
});
test('extend an incomplete window without losing the comparison',async()=>{
 const p=page();
 p.bars[195].close=9;
 assert.equal((await p.ask('compare the last two supply retests over three candles and trace both reversals')).ok,false);
 const retry=await p.ask('try five candles');
 assert.match(retry.text,/Marker 1 moved 6 price units/);
 assert.equal((await p.ask(approval)).ok,true);
 assert.equal(p.layers.length,2);
});
for(const side of ['demand ',''])test('combined preview for '+(side||'both sides'),async()=>{
 const p=page();
 p.bars[195].close=9;p.bars[188].close=9;
 const ask=await p.ask('could you compare the last two '+side+'retests and trace both reversals');
 assert.equal(ask.ok,true,ask.text);
 assert.match(ask.text,/Historical demand/);
 if(!side)assert.match(ask.text,/Historical supply/);
 p.unchanged();
 assert.equal((await p.ask(approval)).ok,true);
});

test('revision cannot silently switch to revised candle data',async()=>{
 const p=await preview();
 p.bars[185].low--;
 assert.equal((await p.ask('trace the faster return instead')).ok,false);
 assert.equal((await p.ask(approval)).ok,false);
 p.unchanged();
});
test('revised preview uses only the newly selected path',async()=>{
 const p=await preview();
 const changed=await p.ask('trace the faster return instead');
 assert.match(changed.text,/Trace marker 2\. Say/);
 assert.equal((await p.ask(approval)).ok,true);
 p.paint();
 const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
 assert.ok(labels.includes('#2 low 9'));
 assert.ok(!labels.includes('#1 low 5'));
});
