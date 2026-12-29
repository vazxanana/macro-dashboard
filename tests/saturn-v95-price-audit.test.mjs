import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 let now=100000;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{speechChart:()=>chart,chartState:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 }});
 t.after(()=>p.live.dispose());
 async function say(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,re,q+' => '+text);
 }
 await say('Set up gold one hour with EMA twenty and mark level 2034.27',/draft started/i);
 return {say,advance:n=>{now+=n;},async preview(price){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level '+price]);
 }};
}
for(const [request,spoken,diff] of [
 ['change level price to 2020.7500',/point seven five zero zero/i,/13\.52 lower/],
 ['the decimal should be digits five zero zero',/point five zero zero/i,/0\.23 higher/]
]){
 test('repeat exact spoken precision and compare canonical prices for '+request,async t=>{
  const s=await session(t);
  await s.say(request,spoken);
  await s.say('read the proposed value',spoken);
  await s.say('compare them',diff);
  await s.say('confirm price correction',spoken);
  await s.say('withdraw the change',/unchanged/i);
  await s.preview('2034.27');
 });
}
test('new decimal answer keeps the proposed whole part named in the question',async t=>{
 const s=await session(t);
 await s.say('change level price to 2020.75',/2020\.75/);
 await s.say('I meant five',/after 2020/);
 await s.say('the decimal should be six',/2034\.27 to 2020\.6/);
 await s.say('compare them',/13\.67 lower/);
 await s.say('confirm price correction',/2034\.27 to 2020\.6/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('2020.6');
});
for(const q of ['no full price','full price?','just the decimal?','no, just the decimal']){
 test('ambiguous selection never authorizes a number: '+q,async t=>{
  const s=await session(t);
  await s.say('the decimal should be five',/point five/);
  await s.say('I meant 2050',/full price 2050/);
  await s.say(q,/full price 2050.*decimal digits/i);
  await s.say('confirm price correction',/full price 2050.*decimal digits/i);
  await s.say('withdraw the change',/unchanged/i);
  await s.preview('2034.27');
 });
}
for(const q of ['I meant two zero five zero','I meant 20 50']){
 test('spoken grouped digits prompt for scope and preserve the original deadline: '+q,async t=>{
  const s=await session(t);
  await s.say('the decimal should be five',/point five/);
  s.advance(25000);
  await s.say(q,/full price 2050.*decimal digits two zero five zero/i);
  await s.say('full price',/2034\.27 to 2050/);
  s.advance(5000);
  await s.say('confirm price correction',/expired/i);
  await s.preview('2034.27');
 });
}
