import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with level 2100.75 and EMA twenty and level 2034.27';
async function session(t,initial=seed){
 let now=100000,freeze=0,preview=null;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const late=[],heard=[];
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,zonePreview:()=>preview,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 },player:{quiet(){},aloud(text,done){heard.push(text);if(heard.length===freeze)late.push(done);else done(true);return true;}}});
 t.after(()=>p.live.dispose());
 async function say(q,re,stop=0){
  freeze=stop;heard.length=0;
  const before=late.length;
  await p.voice(q);
  const text=heard.join(' ');
  assert.deepEqual(p.asked,[],q);
  if(re)assert.match(text,re,q+' => '+text);
  if(stop)assert.equal(late.length,before+1);
  return text;
 }
 await say(initial,/draft started/i);
 return {p,chart,say,late,advance:ms=>now+=ms,change:()=>preview={},async preview(first='2100.75',second='2034.27'){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level '+first+' then add ema 20 then mark level '+second]);
 }};
}
for(const [reply,result] of [['full price','2050'],['just the decimal','2034.205']]){
 test('resolve a full-looking number in decimal mode as '+reply,async t=>{
  const s=await session(t);
  await s.say('change the decimal on the second level to five',/2034\.5/);
  await s.say('I meant 2050',/full price 2050.*decimal digits two zero five zero/i);
  for(const q of ['yes','confirm price correction','what did you hear'])await s.say(q,/full price 2050/i);
  await s.say(reply,/confirm price correction/i);
  await s.say('confirm price correction',/draft only/i);
  await s.preview(undefined,result);
 });
}
test('short replacement can preserve the proposed whole part',async t=>{
 const s=await session(t);
 await s.say('change the second level to 2020.75',/2020\.75/);
 await s.say('I meant five',/full price 5.*after 2020/i);
 await s.say('just the decimal',/2034\.27 to 2020\.5/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview(undefined,'2020.5');
});
test('reviewing the two prices and exact difference requires a fresh readback',async t=>{
 const s=await session(t);
 await s.say('change the second level to 2034.3',/2034\.3/);
 await s.say('what was the original price?',/Original price 2034\.27.*two zero three four point two seven/i);
 await s.say('read the proposed value',/Proposed price 2034\.3.*point three/i);
 await s.say('compare the original and the proposed price',/Original 2034\.27, proposed 2034\.3.*0\.03 higher/i);
 await s.say('what is the difference?',/0\.03 higher/i);
 await s.say('confirm price correction',/2034\.27 to 2034\.3/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview(undefined,'2034.3');
});
test('eight-place difference stays exact',async t=>{
 const s=await session(t,'Set up gold one hour with level 1.00000002');
 await s.say('change level price to 1.00000001',/point zero/);
 await s.say('How far apart are they?',/0\.00000001 lower/);
 await s.say('withdraw the change',/cancelled/i);
});
test('move a pending decimal to another target and compare against that target',async t=>{
 const s=await session(t);
 await s.say('change the decimal on the second level to five',/2034\.5/,2);
 await s.say('move the correction to the first level',/2100\.75 to 2100\.5/,2);
 s.late[0](true);
 await s.say('compare them',/Original 2100\.75, proposed 2100\.5.*0\.25 lower/);
 s.late[1](true);
 await s.say('read back the full revised price',/2100\.75 to 2100\.5/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview('2100.5');
});
for(const q of ['withdraw the change','keep the original price','scratch that','drop this proposal','leave the price alone']){
 test('withdraw without losing draft via '+q,async t=>{
  const s=await session(t);
  await s.say('change the last level to 2040',/2040/);
  await s.say(q,/cancelled.*unchanged/i);
  await s.say('confirm price correction',/no price correction/i);
  await s.preview();
 });
}
for(const q of ['compare them then preview it','move the correction to the first level and approve drawing','withdraw the change and delete everything']){
 test('block '+q,async t=>{
  const s=await session(t);
  await s.say('change the last level to 2040',/2040/);
  await s.say(q,/unchanged/i);
  await s.say('confirm price correction',/no price correction/i);
  await s.preview();
 });
}
for(const cause of ['expiry','panel','preview']){
 test('asking for a difference does not bypass '+cause,async t=>{
  const s=await session(t);
  await s.say('change the last level to 2040',/2040/);
  s.advance(25000);
  await s.say('what is the difference?',/5\.73 higher/i);
  if(cause==='expiry')s.advance(5000);else if(cause==='panel')s.chart.activeChart++;else s.change();
  await s.say('what was the original price?',/changed.*expired/i);
  await s.say('confirm price correction',/no price correction/i);
  s.chart.activeChart=1;await s.preview();
 });
}
test('replace the pending value then withdraw during playback',async t=>{
 const s=await session(t);
 await s.say('change the decimal on the first level to nine',/2100\.9/);
 await s.say('replace the proposed price with 2,095.25',/2100\.75 to 2095\.25/);
 await s.say('original versus proposed price',/2100\.75.*2095\.25.*5\.5 lower/i,2);
 await s.say("don't change it",/cancelled/i);
 s.late[0](true);
 await s.say('confirm price correction',/no price correction/i);
 await s.preview();
});
test('a point in a replacement does not become a fractional string',async t=>{
 const s=await session(t);
 await s.say('change the decimal on the last level to nine',/2034\.9/);
 await s.say('I meant 2050.25',/I heard 2050\.25.*full price/i);
 await s.say('just the decimal',/I heard 2050\.25.*full price/i);
 await s.say('full price',/2034\.27 to 2050\.25/);
 await s.say('confirm price correction',/draft only/i);
 await s.preview(undefined,'2050.25');
});
