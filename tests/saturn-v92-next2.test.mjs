import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with EMA twenty and mark level 2000 and RSI fourteen';
async function session(t){
 let now=100000;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 }});
 t.after(()=>p.live.dispose());
 async function say(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  if(re)assert.match(text,re,q+' => '+text);
  return text;
 }
 await say(seed,/draft started/i);
 return {p,chart,say,advance:ms=>{now+=ms;},async pair(){
  await say('change RSI period to ten or fifteen',/10.*15/);
 },async preview(period=14){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2000 then add rsi '+period]);
 }};
}
test('recover a missing number without repeating the indicator',async t=>{
 const s=await session(t);
 await s.say('Change RSI period to [inaudible]',/which new period.*RSI 14/i);
 await s.say('what do you still need',/which new period.*RSI 14/i);
 await s.say('digits two one',/RSI 14 to 21/i);
 await s.say('I missed that number',/21.*two one/i);
 await s.say('confirm period change',/updated rsi 21/i);
 await s.preview(21);
});
test('a missed replacement retires the previous proposal',async t=>{
 const s=await session(t);
 await s.say('change RSI period to thirty',/14 to 30/);
 await s.say('I meant [unclear]',/which new period/i);
 await s.say('what did you hear',/which new period/i);
 await s.say('twenty one',/14 to 21/);
 await s.say('confirm period change',/updated rsi 21/i);
 await s.preview(21);
});
for(const [position,expected,chosen] of [['first',/25.*15/,'first'],['second',/10.*25/,'second']]){
 test('replace just the '+position+' option',async t=>{
  const s=await session(t);
  await s.pair();
  await s.say('change the '+position+' option to twenty five',expected);
  await s.say('what did you hear',expected);
  await s.say('the '+chosen+' one',/14 to 25/);
  await s.say('confirm period change',/updated rsi 25/i);
  await s.preview(25);
 });
}
test('return to both choices after selecting one',async t=>{
 const s=await session(t);
 await s.pair();
 await s.say('the first one',/14 to 10/);
 await s.say('go back to the options',/10.*15/);
 await s.say('the second one',/14 to 15/);
 await s.say('replace the first choice with twenty',/20.*15/);
 await s.say('the first one',/14 to 20/);
 await s.say('confirm period change',/updated rsi 20/i);
 await s.say('undo voice edit',/previous draft restored/i);
 await s.preview();
});
test('missed alternative keeps the other option through a recap and failed confirmation',async t=>{
 const s=await session(t);
 await s.pair();
 await s.say('change the second option to [inaudible]',/keeping 10.*second option/i);
 for(const q of ['what do you still need','confirm period change','yes','ten','one four'])await s.say(q,/keeping 10.*second option/i);
 await s.say('digits two five',/10.*25/);
 await s.say('the second one',/14 to 25/);
 await s.say('confirm period change',/updated rsi 25/i);
 await s.preview(25);
});
for(const q of ['change the second option to twenty then apply it','replace the first choice with thirty and preview it','change the first option to [inaudible] then delete everything']){
 test('never execute '+q,async t=>{
  const s=await session(t);
  await s.pair();
  await s.say(q);
  await s.say('confirm period change',/no period change/i);
  await s.preview();
 });
}
for(const cause of ['timeout','chart']){
 test('invalidate '+cause+' while keeping the setup',async t=>{
  const s=await session(t);
  await s.pair();
  await s.say('change the first option to [unclear]',/keeping 15/i);
  if(cause==='chart')s.chart.frame='4h';else s.advance(30000);
  await s.say('twenty one',/expired/i);
  s.chart.frame='1h';await s.preview();
 });
}
test('unfinished setup retains other answers through named recovery and revision',async t=>{
 const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h'})});
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold one hour with EMA twenty and SMA and RSI'),/which periods/i);
 assert.match(await p.voice('what did you hear'),/EMA 20.*S M A.*R S I/i);
 assert.match(await p.voice('change EMA period to thirty'),/ema 20 to 30.*S M A.*R S I/i);
 assert.match(await p.voice('RSI [inaudible]'),/EMA 30.*period for R S I/i);
 assert.match(await p.voice('fourteen'),/period.*S M A/i);
 assert.match(await p.voice('what did you hear'),/EMA 30.*RSI 14.*S M A/i);
 assert.match(await p.voice('fifty'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 30 then add sma 50 then add rsi 14']);
});
for(const [entry,attempt] of [
 ['EMA twenty and EMA fifty','change EMA period to thirty'],
 ['EMA twenty and SMA fifty','change EMA period to won for'],
 ['EMA twenty and SMA fifty','change EMA period to twenty then delete everything']
]){
 test('unfinished setup refuses '+attempt,async t=>{
  const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h'})});
  t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up gold one hour with '+entry+' and RSI'),/which period/i);
  const result=await p.voice(attempt);
  if(attempt.endsWith('won for')){
   assert.equal(result,'');
   p.scheduled.get(1300)();await p.flush();
   assert.match(p.spoken.join(' '),/unfinished/i);
  }else assert.match(result,/unchanged/i);
  assert.match(await p.voice('what did you hear'),/EMA 20.*50.*R S I/i);
  assert.deepEqual(p.asked,[]);
 });
}
