import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with EMA twenty and RSI fourteen';
const original=/ema 20.*rsi 14.*no changes/i;
async function session(t){
 let now=100000;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 }});
 t.after(()=>p.live.dispose());
 const say=async(q,re)=>{
  const reply=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  assert.match(reply,re,q+' => '+reply);
 };
 return {chart,say,advance:ms=>{now+=ms;},async begin(){
  await say(seed,/draft started/i);
  await say('change RSI period to thirty',/RSI 14 to 30/i);
 },async preview(parts){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then '+parts]);
 }};
}

for(const retry of ['SMA SMA','S M M A','S M S M A','EMA, sorry I meant SMA']){
 test('repaired name requires a separate clear response after '+retry,async t=>{
  const s=await session(t);
  await s.say('Add em a twenty',/did you mean/i);
  await s.say(retry,/heard simple moving average.*say the name once.*period 20/i);
  await s.say('yes',/did you mean/i);
  await s.say('SMA',/draft started.*sma 20/i);
  await s.preview('add sma 20');
 });
}
test('name correction continued after a pause never accepts the withdrawn name',async t=>{
 const s=await session(t);
 await s.say('Add em a twenty',/did you mean/i);
 await s.say('EMA, sorry I meant',/^$/);
 await s.say('SMA',/heard simple moving average/i);
 await s.say('SMA',/draft started.*sma 20/i);
 await s.preview('add sma 20');
});
for(const restart of ['sorry, I meant','twenty, sorry I meant','I I meant','make that']){
 test('a withdrawn period cannot be confirmed after '+restart,async t=>{
  const s=await session(t);await s.begin();
  await s.say(restart,/dropped the proposed period/i);
  await s.say('confirm period change',/draft unchanged/i);
  await s.say('read voice setup',original);
 });
}
test('pause, target correction and number in separate turns require a fresh readback',async t=>{
 const s=await session(t);await s.begin();
 await s.say('Sorry, I meant',/dropped/i);
 await s.say('EMA',/which new period for EMA 20/i);
 await s.say('twenty five',/EMA 20 to 25.*two five/i);
 await s.say('read voice setup',/ema 20.*rsi 14.*change only EMA 20 to 25/i);
 await s.say('confirm period change',/updated ema 25/i);
 await s.preview('add ema 25 then add rsi 14');
});
test('recognizer ellipsis can join a repeated study name before a complete period',async t=>{
 const s=await session(t);await s.begin();
 await s.say('Sorry, I meant...',/^$/);
 await s.say('EMA, EMA twenty five',/EMA 20 to 25/i);
 await s.say('confirm period change',/updated ema 25/i);
 await s.preview('add ema 25 then add rsi 14');
});
test('a partial name requires the entire indicator again',async t=>{
 const s=await session(t);await s.begin();
 await s.say('No, I meant E M',/repeat the whole indicator/i);
 await s.say('E M A twenty five',/EMA 20 to 25/i);
 await s.say('confirm period change',/updated ema 25/i);
 await s.preview('add ema 25 then add rsi 14');
});
test('a number alone after an unfinished name cannot bind to the old target',async t=>{
 const s=await session(t);await s.begin();
 await s.say('No, I meant E M',/repeat the whole indicator/i);
 await s.say('twenty five',/full indicator name.*unchanged/i);
 await s.say('read voice setup',original);
});
for(const utterance of ['twenty twenty five','one one','15 15']){
 test('a repeated number needs a fresh explicit value after '+utterance,async t=>{
  const s=await session(t);await s.begin();
  await s.say(utterance,/repeated number/i);
  await s.say('digits one one',/RSI 14 to 11.*one one/i);
  await s.say('confirm period change',/updated rsi 11/i);
  await s.preview('add ema 20 then add rsi 11');
 });
}
test('spelled stutter and inline number replacement still need approval',async t=>{
 const s=await session(t);
 await s.say(seed,/draft started/i);
 await s.say('Change R S S I period to twenty one',/RSI 14 to 21/i);
 await s.say('twenty, sorry I meant twenty five',/RSI 14 to 25/i);
 await s.say('yes',/confirm period change/i);
 await s.say('confirm period change',/updated rsi 25/i);
 await s.preview('add ema 20 then add rsi 25');
});
for(const unsafe of ['I meant EMA twenty five and preview it','I meant ATR fourteen','EMA twenty five','I meant EMA twenty five and confirm period change']){
 test('reject '+unsafe,async t=>{
  const s=await session(t);await s.begin();
  await s.say(unsafe,/draft unchanged/i);
  await s.say('read voice setup',original);
 });
}
for(const cause of ['chart','deadline']){
 test('repair cannot renew context after '+cause,async t=>{
  const s=await session(t);await s.begin();s.advance(22000);
  await s.say('I meant',/dropped/i);
  if(cause==='chart')s.chart.frame='4h';else s.advance(8000);
  await s.say('EMA twenty five',/expired/i);s.chart.frame='1h';
  await s.say('read voice setup',original);
 });
}
test('a corrected target with two matching entries needs its original period',async t=>{
 const s=await session(t);
 await s.say('Set up gold one hour with EMA twenty and RSI fourteen and EMA fifty',/draft started/i);
 await s.say('change RSI period to thirty',/RSI 14 to 30/i);
 await s.say('No, I meant EMA thirty five',/which EMA.*20.*50/i);
 await s.say('EMA fifty',/EMA 50 to 35/i);
 await s.say('confirm period change',/updated ema 35/i);
 await s.preview('add ema 20 then add rsi 14 then add ema 35');
});
test('reviewing the unchanged draft does not lose a pending replacement',async t=>{
 const s=await session(t);await s.begin();
 await s.say('I meant',/dropped/i);
 await s.say('read voice setup',/ema 20.*rsi 14.*which new period/i);
 await s.say('twenty five',/RSI 14 to 25/i);
 await s.say('confirm period change',/updated rsi 25/i);
 await s.preview('add ema 20 then add rsi 25');
});
