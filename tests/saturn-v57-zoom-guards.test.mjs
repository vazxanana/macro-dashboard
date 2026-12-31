import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const zoom='zoom to marker one';
const original={from:38,to:138};
async function marked(){
 const p=historyPage();
 let range={...original};
 p.writes=[];
 p.scale=p.cx.chart.timeScale();
 p.scale.getVisibleLogicalRange=()=>({...range});
 p.scale.setVisibleLogicalRange=view=>{p.writes.push({...view});range={...view};};
 assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 return p;
}
for(const [event,change,question=zoom] of [
 ['expired review',p=>p.setNow(31000)],
 ['backward clock',p=>p.setNow(999)],
 ['changed retest',p=>p.bars[194].high++],
 ['revised earlier candle',p=>p.bars[81].high++],
 ['new completed candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['panel switch',p=>p.state.activeChart++],
 ['layout switch',p=>p.state.layout=2],
 ['interval change',p=>p.state.frame='4h'],
 ['market change',p=>p.state.market='xag'],
 ['replacement chart',p=>p.env.drawingChart=()=>({...p.cx})],
 ['unready chart',p=>p.state.ready=false],
 ['replay',p=>p.cx.replay=()=>true],
 ['out of range marker',()=>{},'zoom to marker three']
])test('no change to chart view for '+event,async()=>{
 const p=await marked(),layer=p.layers[0];
 change(p);
 const result=await p.ask(question);
 assert.equal(result.ok,false,result.text);
 assert.deepEqual(p.writes,[]);
 assert.deepEqual(p.scale.getVisibleLogicalRange(),original);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],layer);
});
for(const [reason,view] of [
 ['missing range',null],
 ['inverted range',{from:45,to:35}],
 ['invalid endpoint',{from:12,to:NaN}]
])test('marker zoom refuses '+reason,async()=>{
 const p=await marked();
 p.scale.getVisibleLogicalRange=()=>view;
 assert.equal((await p.ask(zoom)).ok,false);
 assert.deepEqual(p.writes,[]);
});
test('unverified scale cannot report success when the chart silently ignores zoom',async()=>{
 const p=await marked();
 p.scale.setVisibleLogicalRange=view=>p.writes.push(view);
 const result=await p.ask(zoom);
 assert.equal(result.ok,false,result.text);
 assert.ok(p.writes.length>0);
 assert.deepEqual(p.scale.getVisibleLogicalRange(),original);
});
