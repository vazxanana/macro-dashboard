import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const rank='which one had the biggest move';
async function pair(){
 const p=historyPage();
 assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 return p;
}
for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['backward clock',p=>p.setNow(999)],
 ['older retest correction',p=>p.bars[182].high++],
 ['later follow-up correction',p=>p.bars[199].high++],
 ['next completed candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['panel switch',p=>p.state.activeChart++],
 ['layout switch',p=>p.state.layout=2],
 ['frame switch',p=>p.state.frame='4h'],
 ['market switch',p=>p.state.market='xag'],
 ['replacement chart',p=>p.env.drawingChart=()=>({...p.cx})],
 ['unready chart',p=>p.state.ready=false],
 ['replay',p=>p.cx.replay=()=>true]
])test('retest ranking rejects '+event,async()=>{
 const p=await pair(),original=p.layers[0];
 change(p);
 const result=await p.ask(rank);
 assert.equal(result.ok,false,result.text);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],original);
});
test('no completed 20-candle windows for the marked pair',async()=>{
 const p=await pair();
 const result=await p.ask(rank+' after 20 candles');
 assert.match(result.text,/need|pending|insufficient|not enough|no .*complete|no .*have|only|too few/i);
 assert.equal(p.layers.length,1);
});
test('a changing live tick cannot affect a completed retest ranking',async()=>{
 const p=await pair();
 const result=await p.ask(rank);
 assert.equal(result.ok,true,result.text);
 Object.assign(p.bars.at(-1),{high:1e6,close:1e6});
 const again=await p.ask(rank);
 assert.equal(again.ok,true,again.text);
 assert.equal(again.text,result.text);
 assert.equal(p.layers.length,1);
});
