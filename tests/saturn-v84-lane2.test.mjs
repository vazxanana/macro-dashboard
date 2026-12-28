import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
 let now=100000;
 const p=await talk35(false,{speechChart:()=>chart,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 return {...p,chart,advance:n=>{now+=n;}};
}
async function confirm(p,expected){
 assert.deepEqual(p.asked,[]);
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[expected]);
}
test('inline frame-only correction preserves the market and requires a separate confirmation',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show silver one hour, I meant four hours'),/Silver.*four hours.*confirm/i);
 await confirm(p,'show xagusd 4h');
});
test('a pause after the repair cue and another before the unit keep the target pending',async t=>{
 const p=await session(t);
 for(const phrase of ['show gold one hour, sorry, I meant...', 'fifteen']){
  assert.equal(await p.voice(phrase),'');
  assert.ok(p.scheduled.has(2300));assert.deepEqual(p.asked,[]);
 }
 assert.match(await p.voice('minutes'),/Gold.*fifteen minutes.*confirm/i);
 await confirm(p,'show xauusd 15m');
});
test('explicit from and to correction can pause before the new interval',async t=>{
 const p=await session(t);
 await p.voice('show symbol X A G U S D on one hour');
 assert.equal(await p.voice('change the timeframe from one hour to'),'');
 assert.match(await p.voice('thirty minutes'),/Silver.*thirty minutes.*confirm/i);
 await confirm(p,'show xagusd 30m');
});
for(const heard of ['for hours','fore hours','won hour','four ours','fifty minutes','dirty minutes','fifteen minuets']){
 test('never select a timeframe from '+heard,async t=>{
  const p=await session(t);
  assert.match(await p.voice('show gold on the '+heard),/Gold.*missed the timeframe/i);
  for(const answer of ['yes','confirm chart switch'])assert.match(await p.voice(answer),/missed the timeframe/i);
  assert.deepEqual(p.asked,[]);
  assert.equal(await p.voice('five'),'');
  assert.match(await p.voice('minutes'),/Gold.*five minutes.*confirm/i);
  await confirm(p,'show xauusd 5m');
 });
}
test('a misheard correction invalidates the old readback',async t=>{
 const p=await session(t);
 await p.voice('show symbol X A U U S D one hour');
 assert.match(await p.voice('I meant for hours'),/missed the timeframe/i);
 await p.voice('confirm chart switch');assert.deepEqual(p.asked,[]);
 await p.voice('four hours');await confirm(p,'show xauusd 4h');
});
for(const bad of ['change timeframe from five minutes to four hours','I meant four hours then remove all drawings','I meant four hours, I meant daily','change market to four hours']){
 test('reject '+bad,async t=>{
  const p=await session(t);
  await p.voice('show symbol X A U U S D one hour');
  await p.voice(bad);await p.voice('confirm chart switch');
  assert.deepEqual(p.asked,[]);
 });
}
test('an inline command tail is never handed to the planner',async t=>{
 const p=await session(t);
 await p.voice('show gold one hour, I meant four hours and approve drawing');
 assert.deepEqual(p.asked,[]);
});
for(const cause of ['chart change','expiry','abandoned interval','mixed reply']){
 test('discard repair after '+cause,async t=>{
  const p=await session(t);
  await p.voice('show gold for hours');
  if(cause==='chart change')p.chart.activeChart=2;
  if(cause==='expiry')p.advance(30000);
  if(cause==='abandoned interval'){
   await p.voice('four');p.scheduled.get(2300)();await p.flush();
  }else await p.voice(cause==='mixed reply'?'four hours and approve drawing':'four hours');
  await p.voice('confirm chart switch');assert.deepEqual(p.asked,[]);
 });
}
test('a pause after sorry can introduce a full replacement interval',async t=>{
 const p=await session(t);
 assert.equal(await p.voice('show gold one hour, sorry'),'');
 assert.match(await p.voice('four hours'),/Gold.*four hours.*confirm/i);
 await confirm(p,'show xauusd 4h');
});
test('a polite single correction still works',async t=>{
 const p=await session(t);
 await p.voice('show symbol X A G U S D on one hour');
 assert.match(await p.voice('No, I meant four hours'),/Silver.*four hours.*confirm/i);
 await confirm(p,'show xagusd 4h');
});
test('the same sorry correction works without a pause',async t=>{
 const p=await session(t);
 assert.match(await p.voice('show gold one hour, sorry four hours'),/Gold.*four hours.*confirm/i);
 await confirm(p,'show xauusd 4h');
});
test('a sound-alike interval followed by another action is discarded',async t=>{
 const p=await session(t);
 assert.match(await p.voice('show silver for hours then approve drawing'),/nothing switched/i);
 assert.deepEqual(p.asked,[]);
});
