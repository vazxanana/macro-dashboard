import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
test('A conversational multi-study goal stays in spoken order and submits only an explicit preview',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Can you set up gold one hour with EMA twenty and RSI?'),/which period/i);
 assert.match(await p.voice('fourteen'),/draft started.*ema 20.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('Remember the studies while asking for a missing timeframe and refuse to guess units',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Could you set up Nasdaq one hundred with R S I and exponential moving average one hundred and fifty?'),/which chart interval/i);
 assert.match(await p.voice('one'),/minutes or hours/i);
 assert.match(await p.voice('repeat that'),/which chart interval/i);
 assert.match(await p.voice('fifteen minutes'),/which period/i);
 await p.voice('digits one four');
 await p.voice('preview that');
 assert.deepEqual(p.asked,['preview chart setup: show nas100 15m then add rsi 14 then add ema 150']);
});
test('Deictic chart setup checks panel identity and validates every requested step',async t=>{
 const state={market:'gold',frame:'1h',ready:true,activeChart:1,layout:2};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 for(const tail of ['RSI 14 then approve drawing','EMA 999','EMA 20 and EMA 20','RSI 14 and place an order','EMA 20 and remove all drawings']){
  assert.match(await p.voice('Set up this chart with '+tail),/nothing changed/i);
 }
 assert.match(await p.voice('Set up this chart with EMA 20, RSI 14 and ATR'),/which period/i);
 state.activeChart=2;
 assert.match(await p.voice('ten'),/context changed/i);
 assert.deepEqual(p.asked,[]);
});
test('A complete setup is read back before preview and cannot be overwritten by another request',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Please set up silver on the 5-minute chart with EMA 20 and ATR ten'),/draft started.*silver 5 minutes.*ema 20.*atr 10/i);
 assert.match(await p.voice('Set up gold with EMA 20'),/finish or discard/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 5m then add ema 20 then add atr 10']);
});
test('Timeframe and period clarification share a deadline and cannot absorb commands',async t=>{
 let time=100;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return time;}};}});
 t.after(()=>p.live.dispose());
 const goal='Set up gold with RSI and EMA 20';
 await p.voice(goal);time+=29000;
 await p.voice('one hour');time+=1000;
 assert.match(await p.voice('fourteen'),/expired/i);
 await p.voice(goal);
 assert.match(await p.voice('one hour then approve drawing'),/no draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('Sound-alikes require named clarification and keep later studies and periods intact',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold with Emma one hundred and are ess eye fourteen and ATR ten'),/study 1.*100.*E M A/i);
 assert.match(await p.voice('yes'),/study 1/i);
 assert.match(await p.voice('Echo Mike Alpha'),/study 2.*14.*R S I/i);
 assert.match(await p.voice('R S I'),/which chart interval/i);
 assert.match(await p.voice('one hour'),/draft started.*ema 100.*rsi 14.*atr 10/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 100 then add rsi 14 then add atr 10']);
});
test('An unspecified moving average waits for the type before requesting its period',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold one hour with a moving average and R.S.I. 14'),/E M A.*S M A.*W M A.*H M A/i);
 assert.match(await p.voice('simple moving average'),/which period.*S M A/i);
 await p.voice('fifty');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add sma 50 then add rsi 14']);
});
test('Hundreds remain intact without merging the next indicator into the number',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with an E.M.A. one hundred and RSI fourteen and SMA one hundred and fifty');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 100 then add rsi 14 then add sma 150']);
});
test('Uncertain studies cannot be confirmed across a panel switch or with an embedded action',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 const goal='Set up this chart with Emma twenty and RSI fourteen';
 await p.voice(goal);state.activeChart=2;
 assert.match(await p.voice('EMA'),/changed.*no draft/i);
 await p.voice(goal);
 assert.match(await p.voice('EMA and approve drawing'),/no draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('Natural study lists keep spoken order and treat a compound hundred as one number',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 const result=await p.voice('Can you set up gold one hour with EMAs 50, 20 and 200, RSI fourteen and SMA one hundred and fifty?');
 assert.match(result,/draft started.*ema 50.*ema 20.*ema 200.*rsi 14.*sma 150/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 50 then add ema 20 then add ema 200 then add rsi 14 then add sma 150']);
});
test('Choose the type for a whole group and supply the missing interval in the same answer',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up silver with moving averages twenty and fifty and RSI fourteen'),/periods 20, 50/i);
 assert.match(await p.voice('Exponential moving average on fifteen minutes'),/draft started.*ema 20.*ema 50.*rsi 14/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add ema 50 then add rsi 14']);
});
test('A full clarification can fill the period and chart interval while leaving later unknowns open',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold with Emma and RSI');
 assert.match(await p.voice('I meant EMA twenty on four hours'),/which period.*R S I/i);
 await p.voice('fourteen');
 await p.voice('preview that');
 assert.deepEqual(p.asked,['preview chart setup: show gold 4h then add ema 20 then add rsi 14']);
});
test('Conflicting periods, interval substitutions, partial groups and oversized lists fail closed',async t=>{
 const p=await talk35(false,{chartState:()=>({market:'gold',frame:'1h',ready:true})});
 t.after(()=>p.live.dispose());
 for(const body of ['EMA 20 and 20','EMA 1, 2, 3, 4, 5, 6, 7 and 8','EMA one hundred and two hundred','SMA 10 and 30 then approve drawing']){
  assert.match(await p.voice('Set up gold one hour with '+body),/nothing changed/i);
 }
 for(const reply of ['EMA 50','EMA 20 on four hours','EMA twenty on one hour then approve drawing']){
  await p.voice('Set up this chart with Emma twenty');
  assert.match(await p.voice(reply),/no draft started/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('A name can span pauses using mixed initials and phonetic words with a final period and interval',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold with Emma and RSI fourteen');
 for(const part of ['Echo.','M.']){
  assert.equal(await p.voice(part),'');
  assert.ok(p.scheduled.has(1800));
  assert.deepEqual(p.asked,[]);
 }
 assert.match(await p.voice('Alpha twenty on fifteen minutes'),/draft started.*ema 20.*rsi 14/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 20 then add rsi 14']);
});
test('Split full names time out without guessing and the original goal is still available',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with a moving average twenty and ATR ten');
 await p.voice('Exponential moving.');
 assert.ok(p.scheduled.has(1800));
 p.scheduled.get(1800)();await p.flush();
 assert.match(p.spoken.join(' '),/please say the indicator name/i);
 await p.voice('Simple');
 await p.voice('moving');
 assert.match(await p.voice('average'),/draft started.*sma 20.*atr 10/i);
 assert.deepEqual(p.asked,[]);
});
test('Spelled names can include numbers and units, but cannot conceal extra instructions',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 const start='Set up gold with Emma and RSI fourteen';
 for(const invalid of ['Echo Mike Alpha twenty then approve drawing','E as in apple Mike Alpha twenty','E Mike A thirty on one hour and buy']){
  await p.voice(start);
  assert.match(await p.voice(invalid),/no draft started/i);
 }
 await p.voice(start);
 assert.match(await p.voice('Spelled Echo Mike Alpha twenty on one hour'),/draft started.*ema 20.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('A delayed letter cannot renew a pending setup or run after cancellation',async t=>{
 let time=500;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return time;}};}});
 t.after(()=>p.live.dispose());
 const start='Set up gold one hour with Emma twenty';
 await p.voice(start);
 time+=29500;
 await p.voice('E M');
 time+=500;
 p.scheduled.get(500)();await p.flush();
 assert.match(p.spoken.join(' '),/expired/i);
 await p.voice(start);
 await p.voice('Echo');
 const later=p.scheduled.get(1800);
 await p.voice('Cancel');
 later();await p.flush();
 assert.doesNotMatch(p.spoken.join(' '),/draft started|indicator name/i);
 assert.deepEqual(p.asked,[]);
});
async function saved39(t,options={}){
 const p=await talk35(false,options);
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA 20 then add EMA 50 then mark level 2500 then add RSI 14');
 assert.match(await p.voice('Save voice study goal'),/saved indicator/i);
 await p.voice('Discard voice setup');
 return p;
}
test('A natural request transfers only saved studies in order and can add new studies to the draft',async t=>{
 const p=await saved39(t);
 assert.match(await p.voice('Set up silver one hour with my saved studies and ATR ten'),/silver.*ema 20.*ema 50.*rsi 14.*atr 10/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 20 then add ema 50 then add rsi 14 then add atr 10']);
});
test('Goal transfer retains decisions across a missing interval, conversion and unfinished addition',async t=>{
 for(const [answer,expected] of [['Keep duration','ema 80 then add ema 200 then add rsi 56'],['Keep bar counts','ema 20 then add ema 50 then add rsi 14']]){
  const p=await saved39(t);
  assert.match(await p.voice('Set up NAS100 with my saved studies and ATR'),/which chart interval/i);
  assert.match(await p.voice('15 minutes'),/keep bar counts.*ema 20.*keep duration.*ema 80/i);
  assert.match(await p.voice('Yes'),/which do you want/i);
  assert.match(await p.voice(answer),/which period.*A T R/i);
  await p.voice('ten');
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show nas100 15m then add '+expected+' then add atr 10']);
 }
});
test('Invalid duration conversion keeps the alternative available without rounding or substituting defaults',async t=>{
 const p=await saved39(t);
 for(const [frame,reason] of [['4h',/fractional/i],['5m',/500 bars/i],['15m',/repeated/i]]){
  const extra=frame==='15m'?' and EMA 80':'';
  assert.match(await p.voice('Set up silver '+frame+' with my saved studies'+extra),reason);
  assert.match(await p.voice('Keep duration'),reason);
  assert.match(await p.voice('Keep bar counts'),/draft started.*ema 20.*ema 50.*rsi 14/i);
  await p.voice('Discard voice setup');
 }
 assert.deepEqual(p.asked,[]);
});
test('Saved study transfer checks panel identity and rejects action tails, duplicates and excessive groups',async t=>{
 const state={ready:true,market:'gold',frame:'15m',activeChart:1,layout:2};
 const p=await saved39(t,{chartState:()=>state});
 await p.voice('Set up this chart with my saved studies');
 state.activeChart=2;
 assert.match(await p.voice('Keep duration'),/changed or expired/i);
 for(const extra of ['and EMA 20','and approve drawing','and SMA 1, 2, 3, 4 and 5']){
  assert.match(await p.voice('Set up silver one hour with my saved studies '+extra),/no draft started|nothing changed/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('A spoken conversion explanation uses the actual target without accepting a choice or changing the goal',async t=>{
 const p=await saved39(t);
 await p.voice('Set up gold 15m with my saved studies');
 assert.match(await p.voice("What's the difference?"),/1200 to 300 minutes.*80 bars.*which do you want/i);
 await p.voice('Keep duration');
 await p.voice('Discard voice setup');
 assert.match(await p.voice('Review voice study goal'),/ema 20.*ema 50.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('A mixed plan recovers a setup where neither uniform conversion fits and requires explicit selection',async t=>{
 const p=await saved39(t);
 const result=await p.voice('Set up silver 4h with my saved studies and EMA 20');
 assert.match(result,/neither single rule fits.*ema 20 to 5.*bar counts.*ema 50.*rsi 14/i);
 assert.match(await p.voice('yes'),/use that mix/i);
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('Use that mix'),/draft started.*ema 5.*ema 50.*rsi 14.*ema 20/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 4h then add ema 5 then add ema 50 then add rsi 14 then add ema 20']);
});
test('One protected study can force a second to keep its period to prevent duplicates',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMAs 50 and 200 and RSI fourteen');
 await p.voice('Save voice study goal');
 await p.voice('Discard voice setup');
 await p.voice('Set up silver 15m with my saved studies');
 const result=await p.voice('Keep duration where possible but keep EMA 200 unchanged');
 assert.match(result,/rsi 14 to 56.*bar counts.*ema 50.*ema 200/i);
 await p.voice('Use that mix');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 50 then add ema 200 then add rsi 56']);
});
test('A failed revision clears the old proposal and a mixed plan cannot follow a panel switch',async t=>{
 const state={ready:true,market:'silver',frame:'4h',activeChart:1,layout:2};
 const p=await saved39(t,{chartState:()=>state});
 const start='Set up this chart with my saved studies';
 await p.voice(start);
 assert.match(await p.voice('Keep duration where possible'),/ema 20 to 5/i);
 assert.match(await p.voice('Keep duration where possible but keep EMA 99 unchanged'),/exact saved study/i);
 assert.match(await p.voice('Use that mix'),/no draft started/i);
 await p.voice(start);
 await p.voice('Keep duration where possible');
 state.activeChart=2;
 assert.match(await p.voice('Use that mix'),/changed or expired/i);
 assert.deepEqual(p.asked,[]);
});
test('A protected mix survives explanations, conflicting conversion requests and failed constraint retries',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA 20 and ATR 300 and RSI 14');
 await p.voice('Save voice study goal');
 await p.voice('Discard voice setup');
 await p.voice('Set up silver 30m with my saved studies and EMA 20');
 await p.voice('Keep duration where possible but keep RSI 14 unchanged');
 assert.match(await p.voice("What's the difference?"),/bar counts.*rsi 14/i);
 assert.match(await p.voice('Keep duration'),/override a protected/i);
 assert.match(await p.voice('Keep bar counts'),/don’t all fit/i);
 assert.match(await p.voice('Also keep EMA 20 unchanged'),/no combination/i);
 assert.match(await p.voice('Repeat that'),/no combination/i);
 assert.match(await p.voice('Undo that constraint'),/bar counts.*rsi 14/i);
 await p.voice('Use that mix');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 30m then add ema 40 then add atr 300 then add rsi 14 then add ema 20']);
});
test('An explanation identifies chained period collisions and multiple constraints can be reversed separately',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMAs 10, 20 and 40 and RSI 14');
 await p.voice('Save voice study goal');
 await p.voice('Discard voice setup');
 await p.voice('Set up silver 30m with my saved studies');
 await p.voice('Keep duration where possible but keep EMA 40 unchanged');
 assert.match(await p.voice('Why that mix?'),/1 of 4.*ema 10.*duplicate ema 20.*ema 20.*duplicate ema 40.*protected ema 40/i);
 await p.voice('Keep RSI 14 unchanged too');
 assert.match(await p.voice('Why that mix?'),/0 of 4.*protected ema 40.*protected rsi 14/i);
 assert.match(await p.voice('Undo that constraint'),/rsi 14 to 28.*ema 40/i);
 await p.voice('Use that mix');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 30m then add ema 10 then add ema 20 then add ema 40 then add rsi 28']);
});
test('Compare exact intervals with an extra EMA collision and a period ceiling, then change the draft',async t=>{
 const p=await saved39(t);
 await p.voice('Set up silver 4h with my saved studies and EMA 40');
 const reply=await p.voice('Which intervals work?');
 assert.match(reply,/duration: 15 minutes, 1 hour\./i);
 assert.doesNotMatch(reply,/30 minutes|4 hours|\b1 minute\b/i);
 assert.match(await p.voice('Use thirty minutes instead'),/can’t verify/i);
 await p.voice('Use fifteen minutes instead');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add ema 200 then add rsi 56 then add ema 40']);
});
test('Recheck a new period lock after offering alternative frames',async t=>{
 const p=await saved39(t);
 await p.voice('Set up silver 4h with my saved studies');
 await p.voice('Which intervals work?');
 await p.voice('Keep duration where possible but keep EMA 20 unchanged');
 assert.match(await p.voice('Use fifteen minutes instead'),/can’t verify/i);
 await p.voice('Use one hour instead');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 20 then add ema 50 then add rsi 14']);
});
test('Recover when every mix collides without dropping an extra or silently retargeting',async t=>{
 const p=await saved39(t);
 assert.match(await p.voice('Set up silver 4h with my saved studies and EMA 50'),/couldn’t fit.*15 minutes.*30 minutes/i);
 await p.voice('Yes');
 assert.deepEqual(p.asked,[]);
 await p.voice('Thirty minutes');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 30m then add ema 40 then add ema 100 then add rsi 28 then add ema 50']);
});
test('The spoken example is accepted verbatim after playback',async t=>{
 const p=await saved39(t);
 await p.voice('Set up silver 4h with my saved studies');
 await p.voice('Which intervals work?');
 await p.voice('Use 15 minutes instead.');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add ema 200 then add rsi 56']);
});
test('Echo protection still allows interruption during silent synthesis',async t=>{
 let silent=false;
 const line='The chart is showing a steady climb.';
 const player={quiet(){},aloud(text,done){if(text!==line)done(true);return true;},
 natural:{state:()=>({ready:true,selected:'bm_george'}),silentWait:()=>silent}};
 const p=await talk35(false,{player,ask:()=>line});
 t.after(()=>p.live.dispose());
 await p.voice('How does this chart look?');
 await p.voice(line);
 await p.voice(line);
 assert.equal(p.requests.length,3);
 p.speak();
 assert.equal(p.requests.length,3);
 silent=true;
 p.speak();
 assert.equal(p.requests.length,4);
 assert.equal(p.asked.length,1);
});
test('Confirm one recognition error across chart drafts and revoke without losing the draft',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with Emma 20');
 assert.match(await p.voice('E M A and remember this pronunciation'),/remember.*this call.*draft started/i);
 await p.voice('Discard voice setup');
 assert.match(await p.voice('Review study pronunciations'),/emma means E M A/i);
 assert.match(await p.voice('Set up silver 15m with Emma 50 and RSI 14'),/draft started.*ema 50/i);
 assert.match(await p.voice('Forget study pronunciations'),/cleared/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 50 then add rsi 14']);
 await p.voice('Discard voice setup');
 assert.match(await p.voice('Set up gold one hour with Emma 20'),/did you mean/i);
});
test('Pronunciation choices expire on hangup and cannot train a generic moving average or swallow an action',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up silver one hour with are ess eye fourteen');
 assert.match(await p.voice('RSI and remember this pronunciation'),/remember.*this call/i);
 p.live.end();await p.start();
 assert.match(await p.voice('Set up gold 15m with are ess eye twenty'),/did you mean/i);
 await p.voice('RSI and remember this pronunciation then approve drawing');
 await p.voice('Set up gold 15m with moving average twenty');
 await p.voice('EMA and remember this pronunciation');
 assert.match(await p.voice('Review study pronunciations'),/no study pronunciations/i);
 assert.deepEqual(p.asked,[]);
});
test('An explicit correction replaces a misheard period while preserving the other studies and interval',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with moving average twenty and RSI fourteen');
 assert.match(await p.voice('I meant EMA thirty'),/draft started.*ema 30.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 30 then add rsi 14']);
});
test('Correction cannot merge a group, duplicate a study, or insert an action',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 for(const repair of ['I meant EMA thirty','I meant EMA thirty and forty','I meant EMA thirty and sixty then approve drawing']){
  await p.voice('Set up gold one hour with moving averages twenty and fifty and EMA forty');
  assert.match(await p.voice(repair),/no draft started/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('Mixed natural chart setup preserves price precision, studies and previous extremes in order',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA 20 and mark level 2500.5000 and previous day high and low and RSI fourteen');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2500.5 then mark previous day high and low then add rsi 14']);
});
test('Ask for the missing price without losing the other questions and recheck the panel through preview',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 let guard;
 const p=await talk35(false,{chartState:()=>state,ask:(q,check)=>{guard=check;return 'Preview ready.';}});
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up this chart with a price level and Emma twenty and RSI'),/what price/i);
 assert.match(await p.voice('Two thousand ten point two five'),/did you mean/i);
 await p.voice('EMA');
 await p.voice('Fourteen');
 state.activeChart=2;
 assert.match(await p.voice('Preview it'),/no preview submitted/i);
 assert.deepEqual(p.asked,[]);
 state.activeChart=1;
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2010.25 then add ema 20 then add rsi 14']);
 assert.equal(guard('running'),true);
 state.activeChart=2;
 assert.equal(guard('running'),false);
});
test('Reject invalid levels, duplicates, overflow and injected actions before drafting',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 for(const body of ['level 0','level 2500.500000001','level 2500 and level 2500.00','level 2000 then approve drawing','previous week high and low then buy','EMAs 1, 2, 3, 4, 5, 6 and 7 and level 2500']){
  assert.match(await p.voice('Set up gold one hour with '+body),/nothing changed/i);
 }
 await p.voice('Set up gold one hour with a level and EMA 20');
 assert.match(await p.voice('2010 then approve drawing'),/no draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('A mixed correction asks which level and which EMA before making one reversible change',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level 2510 and EMAs 20 and 50 and level 2500');
 assert.match(await p.voice('I meant level two thousand ten point two five and EMA thirty'),/which level.*2010.25/i);
 assert.match(await p.voice('The lower one'),/which E M A/i);
 assert.match(await p.voice('Review my choices'),/level 2500 to 2010.25/i);
 assert.match(await p.voice('The shorter one'),/updated.*2010.25.*ema 30/i);
 await p.voice('Undo voice edit');
 assert.match(await p.voice('Read voice setup'),/2510.*ema 20.*ema 50.*2500/i);
 await p.voice('Redo voice edit');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2510 then add ema 30 then add ema 50 then mark level 2010.25']);
});
test('Level ordinals skip indicators and invalid mixed corrections preserve the entire draft',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level 2500 and EMA 20 and level 2510');
 assert.match(await p.voice('Change the second level to 2520.50'),/updated.*2520.5/i);
 await p.voice('Change EMA 20 to 30 and level 2520.50 to 2500');
 await p.voice('Change level 2500 to 2520 then approve drawing');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500 then add ema 20 then mark level 2520.5']);
});
test('A price reply must select an existing level and a changed panel blocks the preview',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await talk35(false,{chartState:()=>state});
 t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then mark level 2500.5 then mark level 2510');
 await p.voice('I meant level 2520');
 assert.match(await p.voice('2500.6'),/which level/i);
 assert.match(await p.voice('2500.50'),/updated.*2520/i);
 state.activeChart=2;
 assert.match(await p.voice('Preview it'),/no preview submitted/i);
 assert.deepEqual(p.asked,[]);
});
test('Repair the price just dictated during a period question, undo and redo without filling the EMA',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and level');
 await p.voice('Two thousand ten point two six');
 assert.match(await p.voice('No, I meant two thousand ten point two five'),/changed level 2010.26 to 2010.25.*which period/i);
 assert.match(await p.voice('Undo my last answer'),/undone/i);
 assert.match(await p.voice('Redo my last answer'),/restored/i);
 await p.voice('Twenty');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2010.25']);
});
test('A level correction preserves the open pronunciation question and the interval',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with a level and Emma twenty and RSI 14');
 await p.voice('2500');
 assert.match(await p.voice('Change the level to 2501.5'),/changed level.*did you mean/i);
 await p.voice('EMA');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2501.5 then add ema 20 then add rsi 14']);
});
test('Only a unique original level can be changed and a new correction invalidates redo',async t=>{
 const p=await talk35();
 t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level 2500 and level 2510 and RSI');
 for(const q of ['Change the level to 2502','Change level 2510 to 2500','Change level 2500 to 2502 then approve drawing'])
  assert.match(await p.voice(q),/nothing changed/i);
 await p.voice('Change level 2510 to 2511');
 await p.voice('Undo my last answer');
 await p.voice('Change level 2500 to 2502');
 assert.match(await p.voice('Redo my last answer'),/no unfinished answer/i);
 await p.voice('Fourteen');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2502 then mark level 2510 then add rsi 14']);
});
test('A noise-only reply repeats the active study question without losing the last price correction',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with a level and Emma twenty and ATR');
 await p.voice('2510');
 assert.match(await p.voice('[noise].'),/missed.*did you mean/i);
 assert.match(await p.voice('I meant 2511'),/changed level 2510 to 2511/i);
 await p.voice('EMA');
 await p.voice('Ten');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2511 then add ema 20 then add atr 10']);
});
test('Repeating a missing period question preserves a price clarification without changing the deadline',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and ATR');
 await p.voice('2510');
 assert.match(await p.voice('Repeat that question'),/which period/i);
 assert.match(await p.voice('No, I meant 2509.5'),/changed level 2510 to 2509.5/i);
 await p.voice('Ten');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2509.5 then add atr 10']);
});
test('An inaudible interval choice replays only the compatible intervals and keeps the extra study',async t=>{
 const p=await saved39(t);
 await p.voice('Set up silver 4h with my saved studies and EMA 40');
 await p.voice('Which intervals work?');
 assert.match(await p.voice('[inaudible]'),/missed.*duration: 15 minutes, 1 hour/i);
 assert.match(await p.voice('Repeat that'),/duration: 15 minutes, 1 hour/i);
 await p.voice('Fifteen minutes');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add ema 200 then add rsi 56 then add ema 40']);
});
test('Answer level, study, remaining period and chart interval together in a different order',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold with a level and Emma twenty and RSI');
 assert.match(await p.voice('What is still missing?'),/step 1 price.*step 2 indicator name.*step 3.*period.*chart interval/i);
 assert.match(await p.voice('RSI fourteen and EMA twenty and level 2500 on fifteen minutes'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then mark level 2500 then add ema 20 then add rsi 14']);
});
test('Solve overlapping moving average choices as a group and leave the price question open',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with moving average twenty and Emma twenty and a level');
 assert.match(await p.voice('EMA twenty and SMA twenty'),/what price/i);
 await p.voice('2500');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add sma 20 then add ema 20 then mark level 2500']);
});
test('Ambiguous or unsafe multi-answer replies commit nothing before a clean retry',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with a level and moving average twenty and moving average twenty');
 for(const q of ['EMA twenty and SMA twenty','Level 2500 and EMA twenty then approve drawing','Level 2500 and EMA twenty on four hours'])
  assert.match(await p.voice(q),/nothing changed/i);
 assert.match(await p.voice('What is still missing?'),/step 1 price.*step 2 indicator name.*step 3 indicator name/i);
 assert.deepEqual(p.asked,[]);
});
test('A single position resolves two possible assignments and retains the proposed price and interval',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold with level and moving average twenty and moving average twenty');
 const reply=await p.voice('EMA twenty and SMA twenty and level 2500 on fifteen minutes');
 assert.match(reply,/which step.*ema 20.*step 2 or step 3/i);
 assert.match(await p.voice('Repeat the question'),/step 2 or step 3/i);
 assert.match(await p.voice('Step one'),/step 2 or step 3/i);
 assert.match(await p.voice('Step three'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then mark level 2500 then add sma 20 then add ema 20']);
});
test('Multiple independent ambiguities narrow in sequence without silently selecting a price',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and moving average fifty and level and moving average fifty');
 assert.match(await p.voice('Level 2500 and level 2510 and EMA fifty and SMA fifty'),/step 1 or step 3/i);
 assert.match(await p.voice('Step 3'),/step 2 or step 4/i);
 assert.match(await p.voice('Yes'),/step 2 or step 4/i);
 await p.voice('Step 2');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2510 then add ema 50 then mark level 2500 then add sma 50']);
});
test('Unresolved assignments cannot follow a panel switch or contaminate a replacement reply',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await talk35(false,{chartState:()=>state});t.after(()=>p.live.dispose());
 const start='Set up this chart with moving average twenty and Emma twenty and level';
 await p.voice(start);
 await p.voice('EMA twenty and level 2500');
 state.activeChart=2;
 assert.match(await p.voice('Step two'),/changed or expired/i);
 await p.voice(start);
 await p.voice('EMA twenty and level 2500');
 await p.voice('EMA twenty and SMA twenty and level 2510');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add sma 20 then add ema 20 then mark level 2510']);
});
test('Review distinguishes a chosen price from forced study matches and retains remaining positions',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with moving average twenty and Emma twenty and level and level and level');
 await p.voice('EMA twenty and SMA twenty and level 2500 and level 2600 and level 2700');
 await p.voice('Step four');
 const review=await p.voice('What have I chosen so far?');
 assert.match(review,/only one match for step 2.*ema 20/i);
 assert.match(review,/only one match for step 1.*sma 20/i);
 assert.match(review,/you chose step 4.*2500.*step 3 or step 5/i);
 await p.voice('Step five');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add sma 20 then add ema 20 then mark level 2700 then mark level 2500 then mark level 2600']);
});
test('Undo and redo restore earlier alternatives and a fresh branch invalidates redo',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and moving average fifty and level and moving average fifty');
 await p.voice('Level 2500 and level 2510 and EMA fifty and SMA fifty');
 await p.voice('Step three');
 assert.match(await p.voice('Undo my last choice'),/undone.*step 1 or step 3/i);
 assert.match(await p.voice('Redo my last choice'),/restored.*step 3.*2500.*step 2 or step 4/i);
 await p.voice('Go back');
 await p.voice('Step one');
 assert.match(await p.voice('Redo my last answer'),/no choice.*step 1.*2500/i);
 await p.voice('Step four');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500 then add sma 50 then mark level 2510 then add ema 50']);
});
test('Undo an ordinary price answer before committing the indicator, with the original deadline',async t=>{
 let now=500;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with a level and Emma twenty');
 await p.voice('2500');
 now+=29000;
 assert.match(await p.voice('Undo my last answer'),/undone.*what price/i);
 await p.voice('2510');
 assert.match(await p.voice('Review my choices'),/2510.*did you mean/i);
 now+=1000;
 assert.match(await p.voice('Undo my last answer'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('Distinguish similar sounding periods and retain the remaining setup until a specific choice',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and RSI 14');
 assert.match(await p.voice('Fifteen or fifty'),/digits one five.*digits five zero/i);
 assert.match(await p.voice('Yes'),/digits one five/i);
 assert.match(await p.voice('Fifty then approve drawing'),/choose one/i);
 await p.voice('Digits five zero');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 50 then add rsi 14']);
});
test('Compare two candidate periods against the chart and saved goal without choosing for the user',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2,indicators:['RSI 40']};
 const p=await saved39(t,{chartState:()=>state});
 await p.voice('Set up this chart with EMA 20 and RSI');
 await p.voice('Fourteen or forty');
 assert.match(await p.voice('Which matches my chart?'),/only 40 matches/i);
 assert.match(await p.voice('Which matches my saved goal?'),/only 14 matches/i);
 state.indicators=['RSI 40','RSI 14'];
 assert.match(await p.voice('Which matches my chart?'),/both match/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('The first one');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('A named pair can resolve one of several missing studies, with neither reopening the original question',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with RSI and EMA');
 await p.voice('EMA fifteen or fifty');
 assert.match(await p.voice('Neither'),/which periods/i);
 await p.voice('EMA thirteen or thirty');
 await p.voice('The second one');
 await p.voice('Fourteen');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14 then add ema 30']);
});
test('Two alternatives in the original request survive an intervening level and undo',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold one hour with EMA fifteen or fifty and level 2500 and RSI seven or fourteen'),/digits one five/i);
 assert.match(await p.voice('The second one'),/digits one four/i);
 assert.match(await p.voice('Undo my last choice'),/digits one five/i);
 await p.voice('The first one');await p.voice('The second one');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 15 then mark level 2500 then add rsi 14']);
});
test('Compare nominal chart time and choose multiple named alternatives together',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 15m with EMA 15 or 50 and RSI 14 or 40');
 assert.match(await p.voice('How much time does each cover?'),/3 hours and 45 minutes.*12 hours and 30 minutes/i);
 assert.match(await p.voice('RSI 99 and EMA 15'),/nothing changed/i);
 await p.voice('RSI forty and EMA fifty');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 50 then add rsi 40']);
});
test('A conflicting candidate cannot replace an existing study or authorize an action',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold one hour with EMA 20 or 50 then approve drawing'),/nothing changed/i);
 await p.voice('Set up gold one hour with EMA 20 or 50 and EMA 20');
 assert.match(await p.voice('Twenty'),/already in the setup/i);
 await p.voice('Digits five zero');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 50 then add ema 20']);
});
test('A per-study limit solves collisions across alternative groups without dropping a price',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 15m with EMA 10 or 20 and level 2500 and EMA 20 or 50');
 assert.match(await p.voice('Which choices fit within five hours?'),/only one.*ema 10 covers 150.*ema 20 covers 300/i);
 assert.match(await p.voice('Repeat that'),/only one/i);
 await p.voice('Use that fit');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 10 then mark level 2500 then add ema 20']);
});
test('An impossible limit suggests the smallest feasible cap and a tie cannot apply a stale result',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 15m with EMA 20 or 30 and EMA 20 or 50');
 assert.match(await p.voice('Which choices fit within 5 hours?'),/smallest.*450 minutes/i);
 assert.match(await p.voice('Which choices fit within 450 minutes?'),/only one.*ema 30.*ema 20/i);
 assert.match(await p.voice('Which choices fit within 15 hours?'),/3 combinations.*step 1/i);
 assert.match(await p.voice('Use that fit'),/unique fit first/i);
 assert.deepEqual(p.asked,[]);
});
test('A follow-up choice includes existing studies in the limit',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 15m with EMA 20 and RSI');
 await p.voice('Fourteen or forty');
 assert.match(await p.voice('Which choices fit within four hours?'),/smallest.*300 minutes/i);
 await p.voice('Which choices fit within five hours?');
 await p.voice('Use that fit');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 20 then add rsi 14']);
});
test('Rank fits by saved periods then live matches without overriding the higher priority',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2,indicators:['EMA 10','ATR 12']};
 const p=await saved39(t,{chartState:()=>state});
 await p.voice('Set up this chart with EMA 10 or 20 and ATR 8 or 12 and level 2500');
 assert.match(await p.voice('Which choices fit within twenty hours?'),/4 combinations/i);
 assert.match(await p.voice('Prefer my saved goal'),/1 of 2.*2 combinations still tie/i);
 assert.match(await p.voice('Prefer visible studies'),/1 of 2.*ema 20.*atr 12/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Use that fit');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 12 then mark level 2500']);
});
test('Visible preference respects time limits and fails closed on changed evidence',async t=>{
 const state={ready:true,market:'gold',frame:'15m',activeChart:1,layout:2,indicators:['EMA 50','RSI 20']};
 const p=await talk35(false,{chartState:()=>state});t.after(()=>p.live.dispose());
 await p.voice('Set up gold 15m with EMA 15 or 50 and RSI 14 or 20');
 await p.voice('Which choices fit within six hours?');
 assert.match(await p.voice('Prefer visible studies'),/1 of 2.*ema 15.*rsi 20/i);
 state.indicators=['RSI 14'];
 assert.match(await p.voice('Use that fit'),/source changed/i);
 await p.voice('Which choices fit within six hours?');
 await p.voice('Prefer visible studies');
 state.activeChart=2;
 assert.match(await p.voice('Repeat that'),/source changed/i);
 assert.deepEqual(p.asked,[]);
});
test('A conflicting replacement pair invalidates the previous proposal',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA 20 and EMA');
 await p.voice('Ten or fifty');
 assert.match(await p.voice('Which choices fit within twenty hours?'),/only one/i);
 await p.voice('Twenty or thirty');
 assert.match(await p.voice('Use that fit'),/no current fit/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Thirty');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 30']);
});
async function ranked39(t){
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2,indicators:['EMA 10','ATR 12']};
 const p=await saved39(t,{chartState:()=>state});
 await p.voice('Set up this chart with EMA 10 or 20 and ATR 8 or 12 and RSI 14 or 18 and level 2500');
 await p.voice('Which choices fit within twenty hours?');
 await p.voice('Prefer my saved goal');
 await p.voice('Prefer visible studies');
 return {p,state};
}
test('Comparing priority orders explains which periods change and keeps the original result',async t=>{
 const {p}=await ranked39(t);
 assert.match(await p.voice('What if I reverse priorities?'),/2 saved and 1 visible.*2 visible and 1 saved.*ema 20 to ema 10.*unchanged/i);
 await p.voice('Use that fit');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 12 then add rsi 14 then mark level 2500']);
});
test('An explicit priority swap reranks all feasible combinations while retaining other steps',async t=>{
 const {p}=await ranked39(t);
 assert.match(await p.voice('Swap priorities'),/ema 20 to ema 10.*priorities reversed/i);
 assert.match(await p.voice('What if I reverse priorities?'),/ema 10 to ema 20.*unchanged/i);
 await p.voice('Use that fit');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10 then add atr 12 then add rsi 14 then mark level 2500']);
});
test('A stale ranking cannot explain or reverse priorities after visible studies change',async t=>{
 const {p,state}=await ranked39(t);
 state.indicators=['EMA 20'];
 assert.match(await p.voice('What if I reverse priorities?'),/source changed/i);
 assert.match(await p.voice('Swap priorities'),/feasible time limit first/i);
 assert.deepEqual(p.asked,[]);
});
test('The next question splits six feasible combinations evenly and applies its answer to the right step',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 10 or 20 and EMA 10 or 30 and RSI 14 or 18 and ATR 12 or 40');
 assert.match(await p.voice('Which choices fit within thirty hours?'),/6 combinations/i);
 assert.match(await p.voice('What should I decide next?'),/step 3.*rsi 14.*rsi 18.*at most 3/i);
 assert.match(await p.voice('The second one'),/3 combinations remain/i);
 assert.match(await p.voice('Keep EMA twenty'),/2 combinations remain/i);
 assert.match(await p.voice('Keep EMA thirty'),/one fit remains/i);
 await p.voice('Use that fit');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 30 then add rsi 18 then add atr 12']);
});
test('An out of range answer cannot drop the duration constraint or reuse a conflicting proposal',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 20 or 50');
 await p.voice('Which choices fit within twenty hours?');
 assert.match(await p.voice('Fifty'),/doesn’t fit/i);
 assert.match(await p.voice('Use that fit'),/doesn’t fit/i);
 assert.match(await p.voice('Undo that constraint'),/undone.*ema 20/i);
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20']);
});
test('An explicit study constraint reranks the remaining choices and can be undone',async t=>{
 const {p}=await ranked39(t);
 assert.match(await p.voice('Keep EMA ten'),/one fit.*ema 10.*atr 12.*rsi 14/i);
 assert.match(await p.voice('Undo that constraint'),/undone.*ema 20/i);
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 12 then add rsi 14 then mark level 2500']);
});
test('Tightening and relaxing a limit keeps explicit choices even when originally implied',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 10 or 20 and RSI 14 or 18');
 await p.voice('Which choices fit within twenty hours?');
 await p.voice('Keep EMA twenty');
 assert.match(await p.voice('Which choices fit within eighteen hours?'),/keeping ema 20.*no combination.*1200/i);
 assert.match(await p.voice('Use that fit'),/unique fit first/i);
 assert.match(await p.voice('Which choices fit within twenty hours?'),/keeping ema 20.*2 combinations/i);
 await p.voice('Keep RSI fourteen');
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('A revised duration reranks against both sources and undo restores the original recommendation',async t=>{
 const {p}=await ranked39(t);
 assert.match(await p.voice('Which choices fit within eighteen hours?'),/preferences.*ema 10.*atr 12.*rsi 14/i);
 assert.match(await p.voice('Undo that constraint'),/undone.*ema 20.*atr 12.*rsi 14/i);
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 12 then add rsi 14 then mark level 2500']);
});
test('A duration revision cannot carry forward a stale chart ranking',async t=>{
 const {p,state}=await ranked39(t);
 state.indicators=['EMA 50'];
 assert.match(await p.voice('Which choices fit within eighteen hours?'),/source changed/i);
 assert.deepEqual(p.asked,[]);
});
test('An explicit period stays locked after widening a limit that already implied it',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 10 or 20');
 await p.voice('Which choices fit within ten hours?');
 await p.voice('Keep EMA ten');
 assert.match(await p.voice('Which choices fit within twenty hours?'),/keeping ema 10.*only one/i);
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10']);
});
async function sharedPeriod39(t){
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 10 or 20 and EMA 10 or 30');
 await p.voice('Which choices fit within thirty hours?');
 return p;
}
test('An ambiguous number is held through a repeat and an invalid step until the user identifies the destination',async t=>{
 const p=await sharedPeriod39(t);
 assert.match(await p.voice('Ten'),/which step.*step 1.*step 2/i);
 assert.match(await p.voice('Repeat that'),/which step/i);
 assert.match(await p.voice('Step three'),/which step/i);
 assert.match(await p.voice('Use that fit'),/which step/i);
 assert.match(await p.voice('Step two'),/one fit.*ema 20.*ema 10/i);
 await p.voice('Use that fit');assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 10']);
});
test('A named period resolves the step Saturn just asked about even if two studies offer it',async t=>{
 const p=await sharedPeriod39(t);
 assert.match(await p.voice('Keep EMA ten'),/2 combinations.*step 1/i);
 assert.match(await p.voice('Keep EMA ten'),/one fit.*ema 10.*ema 30/i);
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10 then add ema 30']);
});
test('An ordinal targets the only remaining open question after duration filtering',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 10 or 50 and RSI 14 or 18');
 await p.voice('Which choices fit within twenty hours?');
 assert.match(await p.voice('The second one'),/one fit.*ema 10.*rsi 18/i);
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10 then add rsi 18']);
});
test('An ambiguous ordinal can be clarified or withdrawn without committing a period',async t=>{
 const p=await sharedPeriod39(t);
 assert.match(await p.voice('The first one'),/which step/i);
 assert.match(await p.voice('Undo that constraint'),/3 combinations/i);
 assert.match(await p.voice('Step two'),/time limit is still active/i);
 assert.match(await p.voice('The first one'),/which step/i);
 assert.match(await p.voice('Step one'),/one fit.*ema 10.*ema 30/i);
 assert.deepEqual(p.asked,[]);
});
test('Mixed spoken letter names preserve the surrounding chart and learn only the confirmed pronunciation',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 const goal='Set up gold fifteen minutes with EMA twenty and R S eye fourteen and ATR ten';
 assert.match(await p.voice(goal),/study 2.*14.*R S I/i);
 assert.match(await p.voice('R S I and remember this pronunciation'),/remember.*draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 20 then add rsi 14 then add atr 10']);
 await p.voice('Discard voice setup');
 assert.match(await p.voice(goal),/draft started/i);
 await p.voice('Discard voice setup');
 assert.match(await p.voice(goal.replace('R S eye','R ess eye')),/study 2.*R S I/i);
});
test('A spelled ATR retains its first letter, including when preceded by an article',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold 1h with A T R ten and an A T R twenty'),/draft started.*atr 10.*atr 20/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add atr 10 then add atr 20']);
});
test('A second ambiguous reply cannot replace the period awaiting a step number',async t=>{
 const p=await sharedPeriod39(t);
 assert.match(await p.voice('Ten'),/which step/i);
 assert.match(await p.voice('The second one'),/which step.*number/i);
 assert.match(await p.voice('Thirty'),/which step.*number/i);
 assert.match(await p.voice('Step two'),/one fit.*ema 20.*ema 10/i);
 assert.deepEqual(p.asked,[]);
});
test('Mixed initials never authorize appended actions',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up silver 1h with double u em a fifty and ay tee are ten'),/study 1.*W M A/i);
 assert.match(await p.voice('WMA'),/study 2.*A T R/i);
 assert.match(await p.voice('ATR and buy gold'),/no draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('Confirming a mixed spelling keeps the two periods and supports undo, redo and time filtering',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold 1h with EMA 20 and R S eye fourteen or forty and level 2500'),/study 2.*14 or 40.*R S I/i);
 assert.match(await p.voice('R S I'),/14.*digits.*40/i);
 assert.match(await p.voice('Undo my last answer'),/undone.*study 2.*14 or 40/i);
 assert.match(await p.voice('Redo my last answer'),/restored.*14.*digits.*40/i);
 assert.match(await p.voice('Which choices fit within twenty hours?'),/only one.*rsi 14/i);
 await p.voice('Use that fit');assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then mark level 2500']);
});
test('A joint reply resolves both uncertain names and periods without accepting unoffered values',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up silver 15m with moving average ten or twenty and are ess eye fourteen or forty'),/study 1.*10 or 20/i);
 assert.match(await p.voice('EMA fifty and RSI fourteen'),/nothing changed/i);
 assert.match(await p.voice('EMA and RSI fourteen'),/nothing changed/i);
 assert.match(await p.voice('RSI forty and SMA twenty'),/draft started.*sma 20.*rsi 40/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add sma 20 then add rsi 40']);
});
test('Repeating spelled initials after the question receives the period choices again',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA twenty or fifty');
 await p.voice('E M A');
 p.scheduled.get(1300)();await p.flush();
 assert.match(p.spoken.join(' '),/20.*digits.*50/i);
 await p.voice('The second one');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 50']);
});
test('A spoken number can finish a spelled answer after a short pause',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA twenty or fifty');
 await p.voice('E M A');
 assert.match(await p.voice('Twenty'),/draft started.*ema 20/i);
 assert.deepEqual(p.asked,[]);
});
test('Confirm both study names out of order and solve all outstanding periods with the same time limit',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up silver 15m with moving average ten or twenty and are ess eye fourteen or forty and ATR ten or thirty and level 2500');
 assert.match(await p.voice('RSI and EMA'),/E M A.*10.*digits.*20/i);
 assert.match(await p.voice('Which choices fit within four hours?'),/only one.*ema 10.*rsi 14.*atr 10/i);
 await p.voice('Use that fit');assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 10 then add rsi 14 then add atr 10 then mark level 2500']);
});
test('Ambiguous names are assigned to the requested steps without transferring their period pairs',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold with moving average ten or twenty and moving average fourteen or forty');
 assert.match(await p.voice('SMA and EMA on fifteen minutes'),/which step.*sma.*step 1 or step 2/i);
 assert.match(await p.voice('Step two'),/E M A.*10.*digits.*20/i);
 assert.match(await p.voice('Undo my last choice'),/which step.*sma/i);
 assert.match(await p.voice('Redo my last choice'),/E M A.*10.*digits.*20/i);
 assert.match(await p.voice('Twenty'),/S M A.*14.*digits.*40/i);
 await p.voice('Fourteen');assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 20 then add sma 14']);
});
test('Names alone cannot silently bypass a competing study with a fixed period',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with Emma fifty and moving average ten or twenty and R S eye fourteen or forty');
 assert.match(await p.voice('EMA and RSI'),/nothing changed/i);
 assert.match(await p.voice('Repeat that'),/study 1.*50.*E M A/i);
 assert.deepEqual(p.asked,[]);
});
test('Correct the destination of a spoken period without dropping the original duration or replaying the setup',async t=>{
 const p=await sharedPeriod39(t);
 await p.voice('Ten');
 assert.match(await p.voice('I meant step two'),/one fit.*ema 20.*ema 10/i);
 assert.match(await p.voice('No, I meant step one'),/one fit.*ema 10.*ema 30/i);
 assert.match(await p.voice('Undo that constraint'),/undone.*ema 20.*ema 10/i);
 await p.voice('I meant step one');
 await p.voice('Use that fit');assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10 then add ema 30']);
});
test('Correct a clarified number using its original step even after Saturn asks about another step',async t=>{
 const p=await sharedPeriod39(t);
 await p.voice('Ten');await p.voice('Step two');
 assert.match(await p.voice('Sorry, I meant thirty'),/2 combinations.*step 1/i);
 assert.match(await p.voice('I meant digits one zero'),/one fit.*ema 20.*ema 10/i);
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 10']);
});
test('Unverified corrections block stale acceptance and respect the original setup deadline',async t=>{
 let time=500;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return time;}};}});t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 10 or 20 and EMA 10 or 30');
 await p.voice('Which choices fit within thirty hours?');
 await p.voice('Ten');await p.voice('Step two');
 assert.match(await p.voice('I meant step one and buy gold'),/unclear/i);
 assert.match(await p.voice('Use that fit'),/unclear/i);
 assert.match(await p.voice('I meant forty'),/doesn’t fit/i);
 assert.match(await p.voice('Use that fit'),/doesn’t fit/i);
 time+=29000;
 assert.match(await p.voice('I meant step one'),/one fit.*ema 10.*ema 30/i);
 time+=1000;
 assert.match(await p.voice('Use that fit'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('A definition during an uncertain study confirmation returns to the original question without accepting the study',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up silver 15m with Emma twenty and RSI fourteen');
 assert.match(await p.voice('What does that stand for?'),/exponential moving average.*recent prices.*study 1.*20/i);
 assert.match(await p.voice('What is RSI?'),/relative strength index.*gains.*study 1/i);
 await p.voice('EMA');assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14']);
});
test('A brief comparison helps decide a moving average without treating the first name as the selection',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with moving average fifty and ATR ten');
 assert.match(await p.voice('What does that stand for?'),/please name.*study 1/i);
 assert.match(await p.voice('What is the difference between EMA and SMA?'),/exponential.*simple.*equal weight.*study 1/i);
 await p.voice('SMA');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add sma 50 then add atr 10']);
});
test('Definitions use the focused period question and preserve its ranked alternatives',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA 10 or 20 and EMA 10 or 30 and RSI 14 or 18');
 await p.voice('Which choices fit within thirty hours?');
 await p.voice('What should I decide next?');
 assert.match(await p.voice('What does it stand for?'),/relative strength index.*step 3.*14.*18/i);
 await p.voice('The second one');await p.voice('Keep EMA twenty');await p.voice('Keep EMA thirty');
 await p.voice('Use that fit');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 30 then add rsi 18']);
});
test('A side question does not extend the setup deadline or hide stale evidence',async t=>{
 let time=500;
 const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return time;}};}});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with RSI fourteen or forty');
 time+=29000;
 assert.match(await p.voice('What does RSI stand for?'),/relative strength index.*14.*40/i);
 time+=1000;
 assert.match(await p.voice('Digits one four'),/expired/i);
 const ranked=await ranked39(t);
 ranked.state.indicators=['EMA 50'];
 assert.match(await ranked.p.voice('What is ATR?'),/source changed/i);
 assert.deepEqual(ranked.p.asked,[]);assert.deepEqual(p.asked,[]);
});
test('A bare spoken name answers a definition request without prematurely starting a chart draft',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with moving average twenty and ATR ten');
 await p.voice('What does it stand for?');
 assert.match(await p.voice('Repeat that'),/please name/i);
 assert.match(await p.voice('S M A'),/simple moving average.*equal weight.*study 1/i);
 assert.match(await p.voice('Repeat that'),/simple moving average.*equal weight/i);
 assert.match(await p.voice('EMA'),/draft started.*ema 20/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 10']);
});
test('Conversational follow-ups compare the last explanation rather than the unresolved chart step',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up silver 15m with Emma twenty and ATR ten');
 await p.voice('What is RSI?');
 assert.match(await p.voice('What about SMA?'),/simple moving average.*study 1/i);
 assert.match(await p.voice('Compare that with WMA'),/simple moving average.*weighted moving average.*study 1/i);
 assert.match(await p.voice('And HMA?'),/Hull moving average.*study 1/i);
 await p.voice('EMA');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add atr 10']);
});
test('Exit a definition clarification and select an indicator without having to ask for its explanation',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with moving average twenty');
 await p.voice('What does that stand for?');
 assert.match(await p.voice('Back to the setup'),/study 1.*20/i);
 assert.match(await p.voice('SMA'),/draft started.*sma 20/i);
 assert.deepEqual(p.asked,[]);
});
test('A spoken ordinal follows comparison order, not the default list of moving averages',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with moving average twenty and RSI fourteen');
 await p.voice('Compare SMA and EMA');
 assert.match(await p.voice('Use the second one'),/draft started.*ema 20.*rsi 14/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('A comparison cannot insert an unoffered indicator or drop the two pending periods',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with moving average twenty or fifty');
 await p.voice('Compare RSI and WMA');
 assert.match(await p.voice('The first one'),/isn’t offered.*study 1/i);
 assert.match(await p.voice('The second indicator'),/W M A.*20.*50/i);
 await p.voice('The first one');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add wma 20']);
});
test('Ambiguous ordinal after comparing studies needs a period clarification and keeps the time limit',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA twenty or fifty and RSI 14');
 await p.voice('Which choices fit within twenty hours?');
 await p.voice('Compare EMA and SMA');
 assert.match(await p.voice('The second one'),/you compared.*second period/i);
 assert.match(await p.voice('The second period'),/doesn’t fit/i);
 assert.match(await p.voice('Use that fit'),/doesn’t fit/i);
 await p.voice('Undo that constraint');
 await p.voice('Use that fit');assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('A relative answer cannot act on an outdated visible preference',async t=>{
 const {p,state}=await ranked39(t);
 await p.voice('Compare EMA and RSI');
 state.indicators=['RSI 18'];
 assert.match(await p.voice('The first period'),/source changed/i);
 assert.deepEqual(p.asked,[]);
});
async function gap39(t){
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2,indicators:['EMA 50','SMA 20','RSI 14']};
 const p=await saved39(t,{chartState:()=>state});
 await p.voice('Set up this chart with moving average twenty');
 await p.voice('Compare EMA and SMA');
 return {p,state};
}
test('Filter visible studies by the discussed names and refresh periods on repeat',async t=>{
 const {p,state}=await gap39(t);
 const result=await p.voice('Which are visible?');
 assert.match(result,/visible among.*ema 50.*sma 20/i);assert.doesNotMatch(result,/rsi/i);
 state.indicators=['SMA 30'];
 assert.match(await p.voice('Repeat that'),/visible among.*sma 30/i);
 state.indicators=['untrusted content'];
 assert.match(await p.voice('Repeat that'),/can’t verify/i);
 assert.deepEqual(p.asked,[]);
});
test('Compare exact periods across the saved goal and current panel and draft only the missing match',async t=>{
 const {p}=await gap39(t);
 await p.voice('Which are visible?');
 assert.match(await p.voice('Compare those with my saved goal'),/saved but not visible, ema 20.*visible only, sma 20.*in both, ema 50/i);
 assert.match(await p.voice('Use the missing study'),/draft started.*ema 20/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20']);
});
test('A stale comparison or multiple missing periods cannot choose a study',async t=>{
 const {p,state}=await gap39(t);
 await p.voice('Compare those with my saved goal');
 state.indicators=['SMA 20'];
 assert.match(await p.voice('Use the missing study'),/comparison changed/i);
 assert.match(await p.voice('Repeat that'),/ema 20.*ema 50/i);
 assert.match(await p.voice('Use the missing study'),/one distinct missing/i);
 state.activeChart=2;
 assert.match(await p.voice('Repeat that'),/changed or expired/i);
 assert.deepEqual(p.asked,[]);
});
test('A hidden study stays out of the visible list and blocks automated gap selection',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:1,indicators:['ema','ema'],legendPanel:1};
 let shown=true;
 const p=await saved39(t,{chartState:()=>state,setup:w=>{
  w.document.querySelector=()=>({getClientRects:()=>shown?[1]:[],querySelectorAll:()=>['EMA 50','EMA 20'].map((textContent,i)=>({
   dataset:{ind:String(i)},classList:{contains:()=>i===1},querySelector:()=>({getClientRects:()=>[1],textContent})
  }))});
 }});
 await p.voice('Set up this chart with moving average twenty');
 await p.voice('Compare EMA and SMA');
 assert.match(await p.voice('Which are visible?'),/visible among those indicators, ema 50\./i);
 await p.voice('Compare those with my saved goal');
 assert.match(await p.voice('Use the missing study'),/hidden or repeated/i);
 shown=false;
 assert.match(await p.voice('Repeat that'),/can’t verify/i);
 assert.deepEqual(p.asked,[]);
});
async function intervalGap39(t,frame,indicators,studies){
 const state={ready:true,market:'gold',frame,activeChart:1,layout:1,indicators};
 const p=await saved39(t,{chartState:()=>state});
 await p.voice('Set up this chart with '+studies);
 await p.voice('Compare EMA and SMA');
 return {p,state};
}
test('Match a saved duration to an equivalent visible period and use only the missing converted study',async t=>{
 const {p}=await intervalGap39(t,'15m',['EMA 80'],'moving average two hundred');
 assert.match(await p.voice('Compare those with my saved goal'),/intervals differ/i);
 assert.match(await p.voice('Compare by duration'),/not visible, ema 200.*in both, ema 80/i);
 await p.voice('Use the missing study');assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 200']);
});
test('Compare bar counts with a different interval and report the change in minutes',async t=>{
 const {p}=await intervalGap39(t,'15m',['EMA 50'],'moving average twenty');
 await p.voice('Compare those with my saved goal');
 assert.match(await p.voice('Compare by bar count'),/1200 to 300 minutes.*3000 to 750 minutes.*not visible, ema 20/i);
 await p.voice('Use the missing study');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 20']);
});
test('A fractional conversion suggests only exact alternatives for all discussed periods',async t=>{
 const {p}=await intervalGap39(t,'4h',['EMA 5'],'moving average twelve');
 const result=await p.voice('Compare by duration');
 assert.match(result,/ema 50 needs 12.5 bars.*exact intervals.*15 minute.*30 minute.*1 hour.*no periods rounded/i);
 assert.doesNotMatch(result,/exact intervals.*(?:4 hours|5 minutes, 15 minutes)/i);
 assert.match(await p.voice('Use the missing study'),/no periods rounded/i);
 assert.deepEqual(p.asked,[]);
});
test('Apply all missing periods in spoken setup order while retaining a level',async t=>{
 const {p}=await intervalGap39(t,'15m',[],'moving average two hundred and moving average eighty and level 2500');
 await p.voice('Compare by duration');
 assert.match(await p.voice('Use all missing studies'),/draft started.*ema 200.*ema 80.*2500/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 200 then add ema 80 then mark level 2500']);
});
test('Ambiguous missing studies cannot partially fill the setup or follow a panel change',async t=>{
 const {p,state}=await intervalGap39(t,'1h',[],'moving average and moving average');
 await p.voice('Compare those with my saved goal');
 assert.match(await p.voice('Use all missing studies'),/unique open step.*nothing changed/i);
 state.activeChart=2;
 assert.match(await p.voice('Use all missing studies'),/changed or expired/i);
 assert.deepEqual(p.asked,[]);
});
