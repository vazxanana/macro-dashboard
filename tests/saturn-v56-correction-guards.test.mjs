import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const adjust='I meant the last twenty candles';
const undo='undo that change',redo='redo that change';
async function checkWindow(p,command,size){
 const result=await p.ask(command);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,new RegExp('\\b'+size+' completed candles','i'));
 assert.equal(p.layers.length,0);
}
async function prepare(command){
 const p=historyPage();
 await checkWindow(p,'compare both retests',100);
 if(command!==adjust)await checkWindow(p,adjust,20);
 if(command===redo)await checkWindow(p,undo,100);
 return p;
}
for(const command of [adjust,undo,redo]){
 for(const [event,change] of [
  ['completed candle revision',p=>p.bars[198].high++],
  ['older sample revision',p=>p.bars[140].high++],
  ['new completed candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
  ['replay',p=>p.cx.replay=()=>true],
  ['deadline',p=>p.setNow(31000)],
  ['clock reversal',p=>p.setNow(999)],
  ['changed market',p=>p.state.market='xag'],
  ['changed frame',p=>p.state.frame='15m'],
  ['changed panel',p=>p.state.activeChart=2],
  ['replaced chart',p=>p.env.drawingChart=()=>({...p.cx})]
 ])test(command+' rejects '+event,async()=>{
  const p=await prepare(command);
  change(p);
  const result=await p.ask(command);
  assert.equal(result.ok,false,result.text);
  assert.match(result.text,/changed|expired|stale|replay/i);
  assert.equal(p.layers.length,0);
 });
}
test('undo validates the additional candles in the restored 100-candle comparison',async()=>{
 const p=await prepare(undo);
 p.bars[81].high++;
 const result=await p.ask(undo);
 assert.equal(result.ok,false,result.text);
 assert.match(result.text,/changed|stale/i);
});
for(const n of [0,201]){
 test('invalid '+n+' candle correction leaves undo and redo intact',async()=>{
  const p=await prepare(undo);
  for(const [command,size] of [[undo,100],[redo,20]]){
   const result=await p.ask('I meant the last '+n+' candles');
   assert.equal(result.ok,false,result.text);
   assert.match(result.text,/1 to 200/i);
   await checkWindow(p,command,size);
  }
 });
}
test('live ticks are excluded and correcting the sample never renews the deadline',async()=>{
 const p=await prepare(adjust);
 p.bars.at(-1).high++;
 p.setNow(30999);
 await checkWindow(p,adjust,20);
 p.setNow(31000);
 const result=await p.ask(undo);
 assert.equal(result.ok,false);
 assert.match(result.text,/expired/i);
});
