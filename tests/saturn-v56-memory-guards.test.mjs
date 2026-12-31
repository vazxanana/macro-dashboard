import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const save='remember this comparison',run='run my saved comparison',forget='forget my saved comparison';
async function comparison(saved=false){
 const p=historyPage();
 const result=await p.ask('compare both retests');
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/Supply .*unchanged 10/i);
 if(saved){
  const memory=await p.ask(save);
  assert.equal(memory.ok,true,memory.text);
 }
 assert.equal(p.layers.length,0);
 return p;
}
for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['backward clock',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['unready chart',p=>p.state.ready=false],
 ['panel switch',p=>p.state.activeChart++],
 ['changed market',p=>p.state.market='xag'],
 ['changed interval',p=>p.state.frame='15m'],
 ['replacement engine',p=>p.env.drawingChart=()=>({...p.cx})],
 ['revision in the older history',p=>p.bars[81].high++],
 ['revision in the last 50 bars',p=>p.bars[194].high++],
 ['new completed candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})]
])test('cannot remember a stale comparison after '+event,async()=>{
 const p=await comparison();
 change(p);
 const result=await p.ask(save);
 assert.equal(result.ok,false,result.text);
 assert.equal(p.layers.length,0);
});

test('saved settings outlast the review, recalculate from current candles and never approve a drawing',async()=>{
 const p=await comparison(true);
 p.setNow(31001);
 for(const bar of p.bars)if(bar.high===13)bar.high=11;
 const result=await p.ask(run);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/after 5 candles/i);
 assert.match(result.text,/100 completed candles/i);
 assert.match(result.text,/Supply .*unchanged 5\b/i);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});

test('a saved comparison is private to its environment, and forgetting removes it there',async()=>{
 const p=await comparison(true),other=historyPage();
 assert.equal((await other.ask(run)).ok,false);
 assert.equal((await p.ask(run)).ok,true);
 assert.equal((await p.ask(forget)).ok,true);
 assert.equal((await p.ask(run)).ok,false);
 assert.deepEqual([p.layers.length,other.layers.length],[0,0]);
});
for(const [event,change] of [
 ['replay',p=>p.cx.replay=()=>true],
 ['unready chart',p=>p.state.ready=false],
 ['bad earlier candle',p=>p.bars[81].high=0],
 ['bad recent candle',p=>p.bars[199].close=NaN],
 ['out of order candles',p=>p.bars[90].time=p.bars[89].time]
])test('saved settings cannot replay old results on '+event,async()=>{
 const p=await comparison(true);
 p.setNow(31001);
 change(p);
 const result=await p.ask(run);
 assert.equal(result.ok,false,result.text);
 assert.doesNotMatch(result.text,/Supply .*unchanged 10/i);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
