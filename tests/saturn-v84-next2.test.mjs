import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
 let now=100000,preview=null;
 const p=await talk35(false,{speechChart:()=>chart,zonePreview:()=>preview,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 return {...p,chart,advance:n=>{now+=n;},changePreview:()=>{preview='new';}};
}
async function target(t){
 const p=await session(t);
 assert.match(await p.voice('Show gold one hour, I meant four hours'),/Gold.*four hours.*confirm/i);
 return p;
}
async function confirm(p,expected){
 assert.deepEqual(p.asked,[]);
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,expected?[expected]:[]);
}
for(const phrase of ['No, I said silver not gold','I meant silver, not gold','Not gold, I said silver','silver instead of gold','No, I said silver, keep the same timeframe','I said X A G U S D not X A U U S D','I said silver four hours not gold']){
 test('repair after timeframe readback: '+phrase,async t=>{
  const p=await target(t);
  assert.match(await p.voice(phrase),/Silver.*four hours.*confirm/i);
  assert.match(await p.voice('yes'),/Silver.*four hours.*confirm/i);
  await confirm(p,'show xagusd 4h');
 });
}
test('repair across two pauses preserves the original market until contrast is complete',async t=>{
 const p=await target(t);
 for(const phrase of ['No, I said...', 'silver, not']){
  assert.equal(await p.voice(phrase),'');
  assert.ok(p.scheduled.has(2300));assert.deepEqual(p.asked,[]);
 }
 assert.match(await p.voice('gold'),/Silver.*four hours.*confirm/i);
 await confirm(p,'show xagusd 4h');
});
test('a market correction cannot restore a discarded interval',async t=>{
 const p=await session(t);
 await p.voice('Show gold for hours');
 assert.match(await p.voice('No, I said silver not gold'),/Silver.*missed the timeframe/i);
 await confirm(p);
 assert.match(await p.voice('fifteen minutes'),/Silver.*fifteen minutes.*confirm/i);
 await confirm(p,'show xagusd 15m');
});
test('an explicit complete replacement can supply a missing interval',async t=>{
 const p=await session(t);
 await p.voice('Show gold for hours');
 assert.match(await p.voice('I said silver daily not gold'),/Silver.*daily.*confirm/i);
 await confirm(p,'show xagusd 1d');
});
for(const phrase of ['I said silver not oil','I said silver not X A G U S D','I said gold not gold','I said silver one hour not gold','silver not gold then approve drawing','I meant silver not gold and open oil','I said silver not gold confirm chart switch','I said silver not gold not oil','I said sliver not gold','I said X A G not gold']){
 test('reject conflicting correction: '+phrase,async t=>{
  const p=await target(t);
  await p.voice(phrase);await confirm(p);
 });
}
test('a second market replacement requires a fresh start',async t=>{
 const p=await target(t);
 await p.voice('I said silver not gold');
 await p.voice('I said gold not silver');
 await confirm(p);
});
for(const reason of ['chart','preview','time','abandoned','cancel']){
 test('invalidate paused market correction on '+reason,async t=>{
  const p=await target(t);
  assert.equal(await p.voice('I said silver not'),'');
  if(reason==='chart')p.chart.activeChart=2;
  if(reason==='preview')p.changePreview();
  if(reason==='time')p.advance(30000);
  if(reason==='abandoned'){p.scheduled.get(2300)();await p.flush();}
  else await p.voice(reason==='cancel'?'cancel chart switch':'gold');
  await confirm(p);
 });
}
test('a pause after the rejected name leaves room for the replacement',async t=>{
 const p=await target(t);
 assert.equal(await p.voice('Not gold...'),'');
 assert.match(await p.voice('silver'),/Silver.*four hours.*confirm/i);
 await confirm(p,'show xagusd 4h');
});
test('a bare correction cue can still introduce a timeframe',async t=>{
 const p=await session(t);
 await p.voice('Show symbol X A U U S D on one hour');
 assert.equal(await p.voice('I meant...'),'');
 assert.match(await p.voice('four hours'),/Gold.*four hours.*confirm/i);
 await confirm(p,'show xauusd 4h');
});
