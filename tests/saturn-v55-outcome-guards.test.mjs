import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function selected(){
 const p=historyPage();
 assert.equal((await p.ask('show a trade opportunity')).ok,true);
 assert.match((await p.ask('show the previous supply retest')).text,/supply retest 5 completed/i);
 return p;
}

test('default outcome uses the next five completed candles and ignores an extreme live tick',async()=>{
 const p=await selected();
 const result=await p.ask('what happened next');
 assert.equal(result.ok,true);
 assert.match(result.text,/\b5\b/);
 p.bars.at(-1).high=987654;
 p.bars.at(-1).close=987654;
 const again=await p.ask('what happened after 5 candles');
 assert.equal(again.ok,true);
 assert.equal(again.text,result.text);
 assert.equal(p.layers.length,0);
});
for(const [count,reason] of [[0,/1 to 50/i],[51,/1 to 50/i],[6,/only 5/i],[50,/only 5/i]]){
 test('no partial or fabricated outcome for '+count+' candles',async()=>{
  const p=await selected();
  const result=await p.ask('what happened after '+count+' candles');
  assert.match(result.text,reason);
  assert.equal(p.layers.length,0);
 });
}
for(const [name,change,reason] of [
 ['updated sample',p=>p.bars[81].high++,/earlier candles changed/i],
 ['updated outcome',p=>p.bars[198].high++,/completed candles changed/i],
 ['new completed candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600}),/completed candles changed/i],
 ['expiry',p=>p.setNow(31000),/expired/i],
 ['clock reversal',p=>p.setNow(999),/expired/i],
 ['replay',p=>p.cx.replay=()=>true,/chart changed/i],
 ['panel change',p=>p.state.activeChart=2,/chart changed/i]
])test('outcome requires the original review after '+name,async()=>{
 const p=await selected();
 change(p);
 const result=await p.ask('what happened next');
 assert.equal(result.ok,false);
 assert.match(result.text,reason);
 assert.equal(p.layers.length,0);
});
test('reading a historical outcome never enables marking or approval',async()=>{
 const p=await selected();
 assert.equal((await p.ask('what happened next')).ok,true);
 assert.equal((await p.ask('mark it')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
