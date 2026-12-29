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
for(const [q,price] of [['the price is 2050','2050'],['the full price is 2,055.01','2055.01'],['the price should be 2040.25','2040.25']]){
 test('an explicit full price exits decimal repair: '+q,async t=>{
  const s=await session(t);
  await s.say('the decimal should be five',/point five/);
  await s.say(q,new RegExp('to '+price+', digits'));
  await s.say('confirm price correction',/draft only/i);
  await s.preview(price);
 });
}
test('withdrawing the proposed full price clears its whole part',async t=>{
 const s=await session(t);
 await s.say('change level price to 2020.75',/2020.75/);
 await s.say('the decimal should be five',/2020.5/);
 await s.say('the price is 2,055',/full price/);
 await s.say('confirm price correction',/full price/);
 await s.say('the decimal should be seven',/2034.27 to 2034.7/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('2034.7');
});
test('a lone digit cannot silently replace a grouped price',async t=>{
 const s=await session(t);
 await s.say('change level price to 2,020.75',/2020.75/);
 await s.say('I meant five',/full price/);
 await s.say('confirm price correction',/full price/);
 await s.say('the full price is five',/to 5, digits five/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('5');
});
for(const [q,retry,price] of [['the decimal should be zero five five','digits zero five five','2034.055'],
 ['change level price to 2,034 point five five three','digits 20 34 point five five three','2034.553']]){
 test('check repeated digits in '+q,async t=>{
  const s=await session(t);
  await s.say(q,/repeated digit/);
  await s.say('confirm price correction',/repeated digit/);
  await s.say(retry,/confirm price correction/);
  await s.say('confirm price correction',/draft only/i);
  await s.preview(price);
 });
}
test('switching from decimal to full price preserves the original deadline',async t=>{
 const s=await session(t);
 await s.say('the decimal should be five',/point five/);
 s.advance(25000);
 await s.say('the price is 2050',/to 2050/);
 s.advance(5000);
 await s.say('confirm price correction',/expired/);
 await s.preview('2034.27');
});
