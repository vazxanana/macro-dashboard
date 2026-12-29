import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t,prices='2040, 2010 and 2070'){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{speechChart:()=>chart,chartState:()=>chart});
 t.after(()=>p.live.dispose());
 async function say(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,re,q+' => '+text);
 }
 await say('Set up gold one hour with EMA twenty',/draft started/i);
 await say('mark levels '+prices,/confirm level list/i);
 return {say,async preview(...values){
  await p.voice('preview it');
  const expected=['show gold 1h','add ema 20',...values.map(n=>'mark level '+n)];
  assert.deepEqual(p.asked,['preview chart setup: '+expected.join(' then ')]);
 }};
}
for(const q of ['remove level 2','replace price two with 9','read level 2','change the decimal on level two to five']){
 test('a price is also a different position in '+q,async t=>{
  const s=await session(t,'2, 3 and 4');
  await s.say(q,/price or a position/i);
  await s.say('confirm level list',/Level 1, 2.*Level 2, 3.*Level 3, 4.*confirm level list/i);
  await s.say('remove level number 2',/Level 1, 2.*Level 2, 4/i);
  await s.say('confirm level list',/queued 2/i);
  await s.preview(2,4);
 });
}
for(const q of ['no remove the first','remove the second?','replace the second with 2011?','change the first to 1999?']){
 test('ambiguity does not edit a list or leave approval armed: '+q,async t=>{
  const s=await session(t);
  await s.say(q,/list is unchanged/i);
  await s.say('confirm level list',/2040.*2010.*2070.*confirm level list/i);
  await s.say('confirm level list',/queued 3/i);
  await s.preview(2040,2010,2070);
 });
}
test('a questionable replacement price keeps the original slot open',async t=>{
 const s=await session(t);
 await s.say('replace the second',/replacement price/i);
 await s.say('2099?',/list is unchanged/i);
 await s.say('confirm level list',/2010.*replacement price/i);
 await s.say('2090',/2040.*2090.*2070/);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2040,2090,2070);
});
for(const first of ['2034.5','digits 20 34 point five']){
 test('discarded price cannot hide a stutter in a replacement after '+first,async t=>{
  const s=await session(t);
  await s.say('replace the second with '+first+', I meant 2050 point zero five five',/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  await s.preview();
 });
}
test('explicit digits in the replacement preserve intentional repeats',async t=>{
 const s=await session(t);
 await s.say('replace the second with 2034.5, I meant digits 20 50 point zero five five',/2050\.055/);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2040,2050.055,2070);
});
