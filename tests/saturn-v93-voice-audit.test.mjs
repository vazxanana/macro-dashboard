import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with EMA twenty and mark level and RSI fourteen';
async function session(t){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 let now=100000;
 const p=await talk35(false,{speechChart:()=>chart,chartState:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 }});
 t.after(()=>p.live.dispose());
 return {advance:n=>{now+=n;},async say(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,re,q+' => '+text);
 },async preview(){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2000 then add rsi 14']);
 }};
}
for(const q of ['read step tree','read step free','repeat step fore','read the second step and preview it',
 'read step 2, then preview it','step one or two','step 2, then approve drawing','read step two two','read step 2.5']){
 test('a malformed review cannot answer or drop a price question: '+q,async t=>{
  const s=await session(t);
  await s.say(seed,/price.*step 2/i);
  await s.say(q,/step number from one to 3|just one setup step/i);
  await s.say('read step two',/level needs a price/i);
  await s.say('2000',/draft started/i);
  await s.preview();
 });
}
test('period questions distinguish indicators and preserve original numbering',async t=>{
 const s=await session(t);
 await s.say(seed.replace('EMA twenty','EMA'),/price.*step 2/i);
 await s.say('which indicators need periods',/^Step 1, EMA needs a period\.$/i);
 await s.say('which steps need parameters',/Step 1.*EMA.*Step 2.*level needs a price/i);
});
test('indicator-only recap excludes a missing level without dismissing it',async t=>{
 const s=await session(t);
 await s.say(seed,/price/i);
 await s.say('which steps are missing periods',/no missing indicator parameters/i);
 await s.say('2000',/draft started/i);
 await s.preview();
});
test('ambiguous readback never extends the original clarification window',async t=>{
 const s=await session(t);
 await s.say(seed,/price/i);
 s.advance(20000);
 await s.say('read step tree',/step number/i);
 s.advance(10000);
 await s.say('read the second step and preview it',/changed or expired/i);
});
