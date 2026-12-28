import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with EMA twenty and RSI fourteen';
const original=/ema 20.*rsi 14.*no changes/i;
async function session(t,initial=seed,player){
 let clock=100000;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,player,setup(w){
  w.Date=class extends Date{static now(){return clock;}};
 }});
 t.after(()=>p.live.dispose());
 async function say(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  if(re)assert.match(text,re,q+' => '+text);
  return text;
 }
 await say(initial,player?null:/draft started/i);
 return {p,chart,say,advance:ms=>{clock+=ms;},async preview(parts){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then '+parts]);
 }};
}

test('study positions skip levels and separate readback from confirmation and preview',async t=>{
 const s=await session(t,'Set up gold one hour with EMA twenty and mark level 2000 and RSI fourteen');
 await s.say('Change only the second indicator period to twenty one',/RSI 14 to 21.*two one/i);
 for(const q of ['yes','confirm period change?','repeat the question'])await s.say(q,/RSI 14 to 21/i);
 await s.say('read voice setup',/ema 20.*level 2000.*rsi 14.*change only/i);
 await s.say('confirm period change',/updated rsi 21.*draft only/i);
 await s.preview('add ema 20 then mark level 2000 then add rsi 21');
});
test('correcting just a number replaces the proposal and creates one undo step',async t=>{
 const s=await session(t);
 await s.say('For the second one, I meant twenty one',/RSI 14 to 21/i);
 await s.say('No, I meant twenty five',/RSI 14 to 25/i);
 await s.say('confirm period change',/updated rsi 25/i);
 await s.say('undo voice edit',/previous draft restored/i);
 await s.say('read voice setup',original);
});
test('identical indicator names need an explicit original period',async t=>{
 const s=await session(t,'Set up gold one hour with EMA twenty and RSI fourteen and EMA fifty');
 await s.say('Change EMA period to thirty',/which EMA.*20.*50/i);
 await s.say('yes',/which EMA/i);
 await s.say('fifty',/EMA 50 to 30/i);
 await s.say('confirm period change',/updated ema 30/i);
 await s.preview('add ema 20 then add rsi 14 then add ema 30');
});
test('compares periods by spelling, bar difference and chart time without choosing',async t=>{
 const s=await session(t);
 await s.say('Change the period of the second indicator to ten or fifteen',/digits one zero.*digits one five/i);
 await s.say('Compare them with the original',/4 bars shorter.*1 bar longer/i);
 await s.say('How much time does each cover?',/10 hours.*15 hours/i);
 await s.say('both',/10.*15/);
 await s.say('the first one',/RSI 14 to 10/i);
 await s.say('confirm period change',/updated rsi 10/i);
 await s.preview('add ema 20 then add rsi 10');
});
for(const number of ['one four','won for','1 4','']){
 test('asks for a fresh number after '+(number||'a pause'),async t=>{
  const s=await session(t);
  const prompt=/which new period.*RSI 14/i;
  const input=('Change RSI period to '+number).trim();
  if(!number||number==='won for'){
   assert.equal(await s.say(input),'');
   s.p.scheduled.get(1300)();await s.p.flush();
   assert.match(s.p.spoken.join(' '),prompt);assert.deepEqual(s.p.asked,[]);
  }else await s.say(input,prompt);
  await s.say('digits two one',/14 to 21/i);
  await s.say('cancel period change',/cancelled/i);
  await s.say('read voice setup',original);
 });
}
for(const q of ['preview it','confirm period change and preview it','no','apply it','digits nine nine nine']){
 test('leaves the draft unchanged after '+q,async t=>{
  const s=await session(t);
  await s.say('Change RSI period to twenty',/confirm period change/i);
  await s.say(q,/unchanged/i);
  await s.say('read voice setup',original);
 });
}
for(const kind of ['timeout','chart']){
 test(kind+' invalidates an outstanding proposal',async t=>{
  const s=await session(t);
  await s.say('Change RSI period to twenty',/confirm period change/i);
  if(kind==='timeout')s.advance(30000);else s.chart.frame='4h';
  await s.say('confirm period change',/expired/i);
  s.chart.frame='1h';await s.say('read voice setup',original);
 });
}
test('duplicate target is refused before confirmation',async t=>{
 const s=await session(t,'Set up gold one hour with EMA twenty and EMA fifty');
 await s.say('Change first indicator period to fifty',/already in the draft/i);
 await s.say('confirm period change',/no period change/i);
 await s.say('read voice setup',/ema 20.*ema 50/i);
});
test('a late callback after an interrupted readback cannot authorize an edit',async t=>{
 let hold=false,late;
 const heard=[];
 const player={quiet(){},aloud(text,done){heard.push(text);if(hold)late=done;else done(true);return true;}};
 const s=await session(t,seed,player);
 hold=true;await s.say('change RSI period to twenty');
 assert.equal(typeof late,'function');hold=false;
 await s.say('stop');late(true);await s.p.flush();
 await s.say('confirm period change');
 await s.say('read voice setup');assert.match(heard.slice(-2).join(' '),original);
});
test('the first ordinal selects an existing EMA and the second selects a replacement value',async t=>{
 const s=await session(t,'Set up gold one hour with EMA twenty and RSI fourteen and EMA fifty');
 await s.say('change EMA period to ten or thirty',/which EMA.*20.*50/i);
 await s.say('the second one',/replacing EMA 50.*10.*30/i);
 await s.say('the first one',/EMA 50 to 10/i);
 await s.say('confirm period change',/updated ema 10/i);
 await s.preview('add ema 20 then add rsi 14 then add ema 10');
});
test('a revised pair supersedes both old alternatives',async t=>{
 const s=await session(t);
 await s.say('change RSI period to ten or twenty',/10.*20/i);
 await s.say('no, I meant fifteen or fifty',/15.*50/i);
 await s.say('twenty',/choose one.*15.*50/i);
 await s.say('the second one',/RSI 14 to 50/i);
 await s.say('confirm period change',/updated rsi 50/i);
 await s.preview('add ema 20 then add rsi 50');
});
test('a continuation inside the pause window still gets a complete readback',async t=>{
 const s=await session(t);
 assert.equal(await s.say('change RSI period to'),'');
 const stale=s.p.scheduled.get(1300);
 await s.say('twenty five',/RSI 14 to 25/i);
 stale();await s.p.flush();
 await s.say('confirm period change',/updated rsi 25/i);
 await s.preview('add ema 20 then add rsi 25');
});
