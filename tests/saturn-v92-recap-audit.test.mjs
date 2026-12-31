import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function interrupt(t,request='Show symbol X A U U S D daily'){
 let hold=false,late,heard=[];
 const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h',layout:1,activeChart:1}),
  player:{quiet(){},aloud(text,done){heard.push(text);if(hold)late=done;else done(true);return true;}}});
 t.after(()=>p.live.dispose());
 hold=true;
 await p.voice(request);
 hold=false;
 assert.equal(typeof late,'function');
 return {async voice(q){heard=[];await p.voice(q);return heard.join(' ');},async confirm(target){
  late(true);
  assert.deepEqual(p.asked,[]);
  await p.voice('confirm chart switch');
  assert.deepEqual(p.asked,target?[target]:[]);
 }};
}
for(const q of ['no daily','no gold','no silver','the interval is silver','the market is four hours','fifteen mins then approve drawing']){
 test('interrupted readback cannot retain or authorize '+q,async t=>{
  const p=await interrupt(t);
  await p.voice(q);
  await p.confirm();
 });
}
for(const [q,target] of [['no four hours','show xauusd 4h'],['No, I meant silver','show xagusd 1d'],['fifteen mins','show xauusd 15m']]){
 test('completed replacement readback after '+q,async t=>{
  const p=await interrupt(t);
  assert.match(await p.voice(q),/confirm/i);
  await p.confirm(target);
 });
}
test('ambiguous interval interruption replaces old timeframe and requires a unit',async t=>{
 const p=await interrupt(t);
 assert.match(await p.voice('I meant five m'),/monthly.*five minutes/i);
 assert.match(await p.voice('minutes'),/Gold.*five minutes.*confirm/i);
 await p.confirm('show xauusd 5m');
});
for(const [request,edit,n] of [['Show cold daily','change the interval to five m',5],['Show gold fifteen m','change the market to cold',15]]){
 test('keep unresolved count through missing market after '+edit,async t=>{
  const p=await interrupt(t,request);
  assert.match(await p.voice(edit),/which market/i);
  assert.match(await p.voice('what do you still need'),/market and timeframe/i);
  assert.match(await p.voice('silver'),/which timeframe/i);
  assert.match(await p.voice('minutes'),/Silver.*minutes.*confirm/i);
  await p.confirm('show xagusd '+n+'m');
 });
}
