import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function review(){
 const p=historyPage();
 assert.match((await p.ask('show a trade opportunity')).text,/possible demand retest/i);
 return p;
}
async function history(){
 const p=await review();
 assert.match((await p.ask('show the previous retest')).text,/supply retest 5 completed/i);
 return p;
}
for(const [event,change,reason] of [
 ['older candle',p=>p.bars[81].high++,/earlier candles changed/i],
 ['recent candle',p=>p.bars[191].high++,/completed candles changed/i],
 ['new close',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600}),/completed candles changed/i],
 ['active panel',p=>p.state.activeChart=2,/chart changed/i],
 ['layout',p=>p.state.layout=2,/chart changed/i],
 ['interval',p=>p.state.frame='4h',/chart changed/i],
 ['market',p=>p.state.market='xag',/chart changed/i],
 ['replay',p=>p.cx.replay=()=>true,/chart changed/i],
 ['replacement chart',p=>p.env.drawingChart=()=>({...p.cx}),/chart changed/i],
 ['expired review',p=>p.setNow(31000),/expired/i],
 ['backward clock',p=>p.setNow(999),/expired/i]
])test('history navigation rejects '+event,async()=>{
 const p=await history();
 change(p);
 const r=await p.ask('older');
 assert.equal(r.ok,false);
 assert.match(r.text,reason);
 assert.equal(p.layers.length,0);
});
test('a live tick is excluded and history navigation never renews the original deadline',async()=>{
 const p=await history();
 p.bars.at(-1).high+=10;
 p.setNow(30999);
 assert.equal((await p.ask('older')).ok,true);
 p.setNow(31000);
 assert.match((await p.ask('why did it qualify')).text,/expired/i);
});
for(const [name,damage] of [
 ['invalid low',bars=>bars[81].low=20],
 ['duplicate timestamp',bars=>bars[81].time=bars[80].time],
 ['missing close',bars=>delete bars[81].close]
])test('no partial count for '+name,async()=>{
 const p=await review();
 damage(p.bars);
 const r=await p.ask('count retests over the last 100 candles');
 assert.equal(r.ok,false);
 assert.match(r.text,/no count reported/i);
});
for(const action of ['mark it','highlight it','draw that setup','mark the retest candle','watch for it','let me know when it happens']){
 test('historical references block '+action,async()=>{
  const p=await history();
  const r=await p.ask(action);
  assert.equal(r.ok,false);
  assert.match(r.text,/read only/i);
  assert.equal((await p.ask('why did it qualify')).ok,true);
  assert.equal(p.layers.length,0);
 });
}
for(const action of ['show the previous retest','compare the last two retests','count retests']){
 test('entering history revokes pending approval via '+action,async()=>{
  const p=await review();
  assert.match((await p.ask('mark it')).text,/approve drawing/i);
  assert.equal((await p.ask(action)).ok,true);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 });
}
