import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
 let now=100000;
 const p=await talk35(false,{speechChart:()=>chart,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 return {...p,chart,expire:()=>now+=30000};
}
async function confirm(p,request){
 assert.deepEqual(p.asked,[]);
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[request]);
}
for(const heard of ['one m','one em','1M','one month']){
 test('never turn '+heard+' into a minute without clarification',async t=>{
  const p=await session(t);
  assert.match(await p.voice('Show silver on the '+heard),/Silver.*monthly.*one minute/i);
  assert.deepEqual(p.asked,[]);
  assert.match(await p.voice('No, I meant minutes, not months'),/Silver.*one minute.*confirm/i);
  await confirm(p,'show xagusd 1m');
 });
}
test('monthly without a count never supplies a number',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show gold monthly'),/Monthly charts are unavailable/);
 await p.voice('minutes');
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[]);
});
for(const heard of ['fife minutes','fifteen mints','fore hrs','thirty minnits']){
 test('clarify '+heard+' without inventing a number',async t=>{
  const p=await session(t);
  assert.match(await p.voice('Show gold '+heard),/Gold.*missed the timeframe/i);
  await p.voice('confirm chart switch');
  assert.deepEqual(p.asked,[]);
  assert.match(await p.voice('five mins'),/five minutes.*confirm/i);
  await confirm(p,'show xauusd 5m');
 });
}
for(const heard of ['fifteen fifteen minutes','fifteen, uh, minutes','fifteen minutes minutes','15 mins']){
 test('read back '+heard,async t=>{
  const p=await session(t);
  assert.match(await p.voice('Open silver on '+heard),/Silver.*fifteen minutes.*confirm/i);
  await confirm(p,'show xagusd 15m');
 });
}
test('a repeated number across a pause still requires a unit',async t=>{
 const p=await session(t);
 assert.equal(await p.voice('Show gold fifteen'),'');
 assert.equal(await p.voice('fifteen'),'');
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('minutes'),/Gold.*fifteen minutes.*confirm/i);
 await confirm(p,'show xauusd 15m');
});
test('a new ambiguous unit retires the previous frame',async t=>{
 const p=await session(t);
 await p.voice('show symbol X A G U S D on one hour');
 assert.match(await p.voice('No, I meant five m'),/monthly/i);
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('four four hrs'),/four hours.*confirm/i);
 await confirm(p,'show xagusd 4h');
});
for(const tail of ['one month and remove all drawings','one m then open silver','fifteen five minutes','five mins and approve drawing','fife minutes and delete everything','fifteen fifteen minutes and approve drawing']){
 test('block '+tail,async t=>{
  const p=await session(t);
  await p.voice('Show gold '+tail);
  await p.voice('confirm chart switch');
  assert.deepEqual(p.asked,[]);
 });
}
for(const cause of ['expiry','panel'])test('reject stale minute answer after '+cause,async t=>{
 const p=await session(t);
 await p.voice('Show gold one m');
 if(cause==='expiry')p.expire();else p.chart.activeChart++;
 await p.voice('minutes');
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[]);
});
test('inline correction can ask about the replacement unit without keeping the first frame',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show gold one hour, I meant fifteen m'),/Gold.*Monthly.*fifteen minutes/i);
 assert.match(await p.voice('minutes'),/Gold.*fifteen minutes.*confirm/i);
 await confirm(p,'show xauusd 15m');
});
test('a repeated unit followed by an action is not a switch',async t=>{
 const p=await session(t);
 await p.voice('Show gold fifteen minutes minutes and remove all drawings');
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[]);
});
test('an abbreviated correction across pauses retains just the market',async t=>{
 const p=await session(t);
 assert.equal(await p.voice('Show silver one hour, I meant...'),'');
 assert.equal(await p.voice('four'),'');
 assert.match(await p.voice('hrs'),/Silver.*four hours.*confirm/i);
 await confirm(p,'show xagusd 4h');
});
test('uncertain count followed by unit alone is insufficient',async t=>{
 const p=await session(t);
 await p.voice('show gold fife minutes');
 await p.voice('minutes');
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[]);
});
for(const heard of ['two months','12mo']){
 test('unsupported monthly count stays out of the planner for '+heard,async t=>{
  const p=await session(t);
  assert.match(await p.voice('Show gold '+heard),/Monthly charts are unavailable/);
  await p.voice('confirm chart switch');
  assert.deepEqual(p.asked,[]);
 });
}
test('conflicting month and minute choices do not dispatch',async t=>{
 const p=await session(t);
 await p.voice('show gold one minute or one month');
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,[]);
});
