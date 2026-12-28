import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const uncertain='Set up Gold 1 hour with M820 and RSI14';
const full='Set up Gold 1 hour with EMA20 and RSI14';
const periods='Set up Gold 1 hour with EMA and RSI';
async function call(t,options={}){
 const a=await talk35(false,options);
 t.after(()=>a.live.dispose());
 return a;
}
async function preview(a,target,parts='add ema 20 then add rsi 14'){
 assert.deepEqual(a.asked,[]);
 await a.voice('Preview it');
 assert.deepEqual(a.asked,['preview chart setup: show '+target+' then '+parts]);
}
test('Keep a held name or period when correcting the destination',async t=>{
 for(const [first,last] of [['EMA','20'],['20','EMA']]){
  const a=await call(t);
  await a.voice(uncertain);await a.voice(first);
  assert.match(await a.voice('Actually, silver instead'),/silver.*which (indicator|period)/i);
  assert.match(await a.voice(last),/draft started.*silver/i);
  await preview(a,'silver 1h');
 }
});
test('A combined target correction has a single undo and redo history entry',async t=>{
 const a=await call(t);await a.voice(uncertain);
 assert.match(await a.voice('Move my setup to silver on four hours'),/silver.*bar counts/i);
 assert.match(await a.voice('undo my last choice'),/gold 1 hour/i);
 assert.match(await a.voice('redo my last choice'),/silver 4 hours/i);
 await a.voice('EMA20');await preview(a,'silver 4h');
});
test('Periods already supplied stay in order and the open one remains answerable after changing interval',async t=>{
 const a=await call(t);await a.voice(periods);await a.voice('20');
 assert.match(await a.voice('Change the timeframe to fifteen minutes'),/gold 15 minutes.*bar counts.*period/i);
 assert.match(await a.voice('What would undo do'),/gold 1 hour/i);
 assert.match(await a.voice('Undo my last answer'),/gold 1 hour/i);
 assert.match(await a.voice('Redo my last answer'),/gold 15 minutes/i);
 await a.voice('14');await preview(a,'gold 15m');
});
test('Completed drafts support spoken market aliases, interval edits and ordinary draft undo',async t=>{
 const a=await call(t);await a.voice(full);
 assert.match(await a.voice('Make that Nasdaq one hundred'),/nas100/i);
 assert.match(await a.voice('Switch the interval to four hours'),/bar counts/i);
 await a.voice('Undo voice edit');await preview(a,'nas100 1h');
});
test('Moving to another market offers only corrections tied to the new target',async t=>{
 const key=' • m820',now=Date.now();
 for(const second of [false,true]){
  const rows=[['gold 1h'+key,'SMA','40',now]];
  if(second)rows.push(['silver 1h'+key,'EMA','20',now]);
  const a=await call(t,{correctionMemory:()=>JSON.stringify(rows)});
  assert.match(await a.voice(uncertain),/sma 40/i);
  const response=await a.voice('Actually silver');
  assert.doesNotMatch(response,/sma 40/i);
  if(second)assert.match(response,/ema 20/i);
  const reply=await a.voice('Use that correction');
  if(!second){assert.match(reply,/unavailable/i);await a.voice('EMA20');}
  await preview(a,'silver 1h');
 }
});
test('Price levels, visible chart bindings, unsupported targets and trailing commands stay put',async t=>{
 const a=await call(t);await a.voice('Start voice setup for gold 1h then mark level 2000');
 assert.match(await a.voice('Use silver instead'),/chart-specific/i);
 await preview(a,'gold 1h','mark level 2000');
 const b=await call(t,{chartState:()=>({market:'xau',frame:'1h',activeChart:1,layout:1,ready:true})});
 assert.match(await b.voice('Start voice setup for current chart then add ema 20'),/draft started/i);
 assert.match(await b.voice('Move the draft to silver'),/original chart/i);
 await preview(b,'gold 1h','add ema 20');
 const c=await call(t);await c.voice(full);
 for(const phrase of ['Move setup to silver and clear drawings','Change market to corn','Change interval to silver','Change market to 15m']){
  assert.match(await c.voice(phrase),/unchanged/i);
 }
 await preview(c,'gold 1h');
});
test('Moving an unanswered setup cannot renew the original 30 second deadline',async t=>{
 let now=Date.now();
 const a=await call(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await a.voice(uncertain);now+=29000;
 assert.match(await a.voice('Change market to silver'),/silver/i);
 now+=1000;
 assert.match(await a.voice('EMA20'),/expired/i);
 assert.deepEqual(a.asked,[]);
});
const compare='What if I switch to fifteen minutes?';
test('Timeframe what-if explains every unchanged span and leaves the draft untouched',async t=>{
 const a=await call(t);await a.voice(full);
 assert.match(await a.voice(compare),/ema 80.*rsi 56.*unchanged/i);
 assert.match(await a.voice('How would the spans change?'),/ema 20.*20 hours.*5 hours.*rsi 14.*14 hours.*3 hours and 30 minutes/i);
 assert.match(await a.voice('Cancel timeframe comparison'),/cancelled/i);
 await preview(a,'gold 1h');
});
test('A second answer can preserve spans after an explanation, independently of bar counts',async t=>{
 const a=await call(t);await a.voice(full);await a.voice(compare);
 await a.voice('How would the spans change?');
 assert.match(await a.voice('Keep the same duration'),/ema 80.*rsi 56.*values can differ/i);
 await preview(a,'gold 15m','add ema 80 then add rsi 56');
 const b=await call(t);await b.voice(full);await b.voice(compare);
 assert.match(await b.voice('Keep the bar counts'),/gold 15 minutes/i);
 await preview(b,'gold 15m');
});
test('A fractional bar blocks a move and the closest exact alternative retains the requested market',async t=>{
 const a=await call(t);await a.voice(full);
 assert.match(await a.voice('Move setup to silver 4h and keep the same duration'),/silver.*rsi 14.*fractional.*30 minutes.*ema 40.*rsi 28/i);
 assert.match(await a.voice('Use the closest exact timeframe'),/silver 30 minutes/i);
 await preview(a,'silver 30m','add ema 40 then add rsi 28');
});
test('An out-of-range conversion cannot apply part of a plan or oversize periods',async t=>{
 const a=await call(t);await a.voice(full);
 assert.match(await a.voice('What if we move to one minute?'),/ema 20.*more than 500.*5 minutes.*ema 240.*rsi 168/i);
 await preview(a,'gold 1h');
});
test('An exact conversion and destination change undo as one draft edit',async t=>{
 const a=await call(t);await a.voice(full);
 assert.match(await a.voice('Move setup to silver 15m preserving the time span'),/silver.*ema 80.*rsi 56/i);
 await a.voice('Undo voice edit');await preview(a,'gold 1h');
});
test('An unfinished period stays open on the new interval and undo restores original counts',async t=>{
 for(const undo of [false,true]){
  const a=await call(t);await a.voice('Set up Gold 1 hour with EMA20 and RSI');
  await a.voice(compare);
  assert.match(await a.voice('Keep the same duration'),/ema 80.*remaining periods.*which period/i);
  if(undo)await a.voice('Undo my last answer');
  await a.voice('14');
  await preview(a,undo?'gold 1h':'gold 15m',undo?undefined:'add ema 80 then add rsi 14');
 }
});
test('Pending indicator clarification can move with converted siblings but a held period cannot be silently reinterpreted',async t=>{
 const a=await call(t);await a.voice(uncertain);await a.voice('EMA');
 await a.voice(compare);assert.match(await a.voice('Keep the same duration'),/rsi 56.*which period/i);
 await a.voice('20');await preview(a,'gold 15m','add ema 20 then add rsi 56');
 const b=await call(t);await b.voice(uncertain);await b.voice('20');
 assert.match(await b.voice(compare),/finish the indicator periods/i);
 await b.voice('EMA');await preview(b,'gold 1h');
});
test('A comparison expires after 30 seconds and is invalid after a draft edit',async t=>{
 let now=Date.now();
 for(const expire of [true,false]){
  const a=await call(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await a.voice(full);await a.voice(compare);
  if(expire)now+=30000;else await a.voice('add SMA 30');
  assert.match(await a.voice('Keep the same duration'),/expired or the setup changed/i);
  await preview(a,'gold 1h',expire?undefined:'add ema 20 then add rsi 14 then add sma 30');
 }
});
test('Every supported interval pair preserves exact spans or leaves the entire source intact',async t=>{
 const frames={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
 for(const [source,from] of Object.entries(frames))for(const [target,to] of Object.entries(frames)){
  if(source===target)continue;
  const a=await call(t),tag=source+' to '+target;
  assert.match(await a.voice('Start voice setup for gold '+source+' then add ema 20 then add rsi 14'),/draft started/i,tag);
  const actual=await a.voice('Change timeframe to '+target+' keeping the same duration');
  const periods=[20,14].map(n=>n*from/to);
  if(periods.every(n=>Number.isInteger(n)&&n>0&&n<=500)){
   assert.match(actual,/nominal spans match/i,tag);
   await preview(a,'gold '+target,'add ema '+periods[0]+' then add rsi '+periods[1]);
  }else{
   assert.match(actual,/unchanged/i,tag);
   await preview(a,'gold '+source);
  }
 }
});
async function comparing(t,source=full,target='silver 4h',options={}){
 const a=await call(t,options);
 await a.voice(source);
 assert.match(await a.voice('What if I switch to '+target+'?'),/unchanged/i);
 return a;
}
test('Best mix preserves exact spans where possible and explains the fractional exception',async t=>{
 const a=await comparing(t);
 assert.match(await a.voice('Find the best mix'),/ema 20 to 5.*bar counts.*rsi 14/i);
 assert.match(await a.voice('Why that mix?'),/1 of 2.*rsi 14.*fractional/i);
 assert.match(await a.voice('Use that mix'),/silver 4 hours.*ema 5.*rsi 14/i);
 await preview(a,'silver 4h','add ema 5 then add rsi 14');
});
test('Explicit duration and fixed count instructions are proposed together and undo together',async t=>{
 const a=await comparing(t);
 assert.match(await a.voice("Keep EMA's time span but leave RSI at 14"),/ema 20 to 5.*rsi 14/i);
 assert.match(await a.voice('Why that mix'),/protected rsi 14/i);
 await a.voice('Use that mix');await a.voice('Undo voice edit');
 await preview(a,'gold 1h');
});
test('When requirements conflict an alternative must be accepted by name and keeps both rules',async t=>{
 const a=await comparing(t);
 await a.voice('Find the best mix');
 assert.match(await a.voice('Keep duration for RSI but leave EMA unchanged'),/fractional.*silver 30 minutes.*ema 20.*rsi 28/i);
 assert.match(await a.voice('Use that mix'),/only the alternative/i);
 assert.match(await a.voice('Use that alternative mix'),/silver 30 minutes.*ema 20.*rsi 28/i);
 await preview(a,'silver 30m','add ema 20 then add rsi 28');
});
test('Repeated indicator families require the period and allow incremental rules and undo',async t=>{
 const a=await comparing(t,'Set up Gold 1 hour with EMA20 and EMA50 and RSI14','15m');
 assert.match(await a.voice('Keep EMA unchanged'),/which ema/i);
 assert.match(await a.voice('Keep EMA twenty unchanged'),/ema 50 to 200.*rsi 14 to 56.*bar counts.*ema 20/i);
 assert.match(await a.voice('Also keep RSI unchanged'),/bar counts.*ema 20.*rsi 14/i);
 assert.match(await a.voice('Undo the last mix rule'),/rsi 14 to 56.*bar counts.*ema 20/i);
 await a.voice('Use that mix');await preview(a,'gold 15m','add ema 20 then add ema 200 then add rsi 56');
});
test('Collision avoidance explains unconverted studies and offers a compatible alternative',async t=>{
 const a=await comparing(t,'Set up Gold 1 hour with EMA20 and EMA5 and RSI14');
 await a.voice('Find the best mix');
 assert.match(await a.voice('Why that mix'),/duplicate ema 5/i);
 assert.match(await a.voice('Keep duration for EMA 20'),/duplicate.*30 minutes.*ema 40.*ema 10/i);
 await a.voice('Use that alternative mix');
 await preview(a,'silver 30m','add ema 40 then add ema 10 then add rsi 28');
});
test('Rule errors invalidate the previous proposal without committing a partial rule',async t=>{
 for(const phrase of ['keep duration for EMA but leave RSI at 15','leave EMA unchanged and keep duration for EMA','keep EMA unchanged and clear drawings']){
  const a=await comparing(t);
  await a.voice('Find the best mix');
  assert.match(await a.voice(phrase),/no mix selected/i,phrase);
  assert.match(await a.voice('Use that mix'),/no mix is ready/i);
  await preview(a,'gold 1h');
 }
});
test('The comparison deadline does not reset on a rule change or explanation',async t=>{
 let now=Date.now();
 const a=await comparing(t,full,'4h',{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 now+=29000;await a.voice('Leave RSI unchanged');await a.voice('Why that mix');
 now+=1000;assert.match(await a.voice('Use that mix'),/expired/i);
 await preview(a,'gold 1h');
});
test('A mix preserves open slots, and clearing rules recalculates the proposal',async t=>{
 const a=await comparing(t,'Set up Gold one hour with EMA20 and RSI14 and ATR');
 assert.match(await a.voice('Leave EMA unchanged'),/bar counts.*ema 20/i);
 assert.match(await a.voice('Clear the mix rules'),/ema 20 to 5/i);
 assert.match(await a.voice('Use that mix'),/which period/i);
 await a.voice('30');await preview(a,'silver 4h','add ema 5 then add rsi 14 then add atr 30');
});
test('Whole-draft choices cannot silently override a newer protected period or alternative',async t=>{
 const a=await comparing(t);
 await a.voice('Keep duration for RSI but leave EMA unchanged');
 assert.match(await a.voice('Why that mix'),/protected ema 20/i);
 assert.match(await a.voice('Use the closest exact timeframe'),/override/i);
 await a.voice('Use that alternative mix');
 await preview(a,'silver 30m','add ema 20 then add rsi 28');
 const b=await comparing(t,full,'15m');
 await b.voice('Leave RSI at 14');
 assert.match(await b.voice('Keep the same duration'),/override/i);
 await b.voice('Clear the mix rules');await b.voice('Keep the same duration');
 await preview(b,'gold 15m','add ema 80 then add rsi 56');
});
test('Follow-up intervals retain a market and constraints even after a conflict',async t=>{
 const a=await comparing(t);
 await a.voice('Keep duration for RSI but leave EMA unchanged');
 assert.match(await a.voice('What about 30 minutes?'),/silver 30 minutes.*rsi 14 to 28.*ema 20/i);
 assert.match(await a.voice('What rules are active?'),/rsi 14 duration.*ema 20 bar count/i);
 assert.match(await a.voice('What if I switch to fifteen minutes?'),/silver 15 minutes.*rsi 14 to 56.*ema 20/i);
 await a.voice('Use that mix');
 await preview(a,'silver 15m','add ema 20 then add rsi 56');
});
test('A named replacement market uses the original counts, with no compounded conversion',async t=>{
 const a=await comparing(t);
 await a.voice('Leave RSI unchanged');
 await a.voice('How about Nasdaq 100 on fifteen minutes?');
 assert.match(await a.voice('What about 30 minutes?'),/nas100 30 minutes.*ema 20 to 40.*rsi 14/i);
 await a.voice('Use that mix');await preview(a,'nas100 30m','add ema 40 then add rsi 14');
});
test('Pair comparison preserves requested order while recommending more matched spans',async t=>{
 const a=await comparing(t);
 assert.match(await a.voice('Compare four hours with fifteen minutes'),/option 1.*4 hours.*1 of 2.*option 2.*15 minutes.*2 of 2.*recommend 15 minutes/i);
 assert.match(await a.voice('Why that timeframe?'),/2 of 2.*0 minutes/i);
 assert.match(await a.voice('Explain the first option'),/ema 20 becomes 5.*rsi 14.*14 hours to 56 hours/i);
 assert.match(await a.voice('How would the spans change?'),/silver 15 minutes.*ema 20 becomes 80.*rsi 14 becomes 56/i);
 assert.match(await a.voice('Keep the bar counts'),/which timeframe/i);
 await a.voice('Use the first option');await preview(a,'silver 4h','add ema 5 then add rsi 14');
});
test('A blocked option keeps its position and cannot be chosen',async t=>{
 const a=await comparing(t);
 await a.voice('Keep duration for RSI');
 assert.match(await a.voice('Compare four hours and 30 minutes'),/option 1.*cannot meet.*option 2.*30 minutes/i);
 assert.match(await a.voice('Use the first option'),/unavailable/i);
 await a.voice('Use the second option');await preview(a,'silver 30m','add ema 40 then add rsi 28');
});
test('Ranking accounts for total drift before distance and honors fixed bar counts',async t=>{
 const a=await comparing(t,full,'silver 5m');
 await a.voice('Leave EMA unchanged');
 assert.match(await a.voice('Which timeframe keeps the most spans?'),/recommend 30 minutes/i);
 assert.match(await a.voice('Why that timeframe?'),/1 of 2.*600 minutes/i);
 await a.voice('Use the recommended option');await preview(a,'silver 30m','add ema 20 then add rsi 28');
});
test('Changing rules, an invalid comparison, editing the draft or expiry invalidate ordinal choices',async t=>{
 for(const command of ['Leave EMA unchanged','Compare 4h and 4h','Add ATR 20','wait']){
  let now=Date.now();
  const a=await comparing(t,full,'4h',{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await a.voice('Compare 15m and 30m');
  if(command==='wait')now+=30000;else await a.voice(command);
  assert.match(await a.voice('Use the second option'),/unavailable|expired|changed/i,command);
  await preview(a,'gold 1h',command==='Add ATR 20'?'add ema 20 then add rsi 14 then add atr 20':undefined);
 }
});
test('Unfinished studies keep their open positions through a ranked selection',async t=>{
 const a=await comparing(t,'Set up Gold 1 hour with EMA20 and ATR and RSI14');
 assert.match(await a.voice('Which timeframe keeps the most spans?'),/recommend 30 minutes/i);
 assert.match(await a.voice('Use the recommended option'),/which period/i);
 await a.voice('10');await preview(a,'silver 30m','add ema 40 then add atr 10 then add rsi 28');
});
test('Explain a rejected selection and accept only the reviewed minimum exception',async t=>{
 const a=await comparing(t);
 await a.voice('Keep duration for RSI');
 await a.voice('Compare four hours and thirty minutes');
 assert.match(await a.voice('Use the first option'),/unavailable/i);
 assert.match(await a.voice('Use that exception'),/no exception/i);
 assert.match(await a.voice("Why won't that work?"),/1 rule change.*fractional.*14 hours to 56 hours/i);
 assert.match(await a.voice('Explain the exception'),/ema 20 becomes 5.*rsi 14 stays at 14/i);
 assert.match(await a.voice('What rules are active'),/rsi 14 duration/i);
 assert.match(await a.voice('Use that exception'),/silver 4 hours.*ema 5.*rsi 14/i);
 await preview(a,'silver 4h','add ema 5 then add rsi 14');
});
test('Two equally small repairs can be reviewed without changing the draft',async t=>{
 const a=await comparing(t,'Set up Gold one hour with EMA20 and EMA80','15m');
 await a.voice('Keep duration for EMA20 but leave EMA80 unchanged');
 assert.match(await a.voice('What would have to change?'),/1 rule change.*duplicate ema 80 from step 1.*ema 80.*ema 320.*1 of 2/i);
 assert.match(await a.voice('Show another exception'),/duplicate ema 80 from step 2.*ema 20, ema 80.*2 of 2/i);
 assert.match(await a.voice('What is the smallest change?'),/2 of 2/i);
 await a.voice('Use that exception');await preview(a,'gold 15m','add ema 20 then add ema 80');
});
test('A multi-conflict repair identifies all and only the necessary exceptions',async t=>{
 const a=await comparing(t,'Set up Gold one hour with EMA20 and RSI14 and ATR10');
 await a.voice('Keep duration for EMA and keep duration for RSI and keep duration for ATR');
 assert.match(await a.voice('What would have to change?'),/2 rule changes.*rsi 14.*atr 10.*ema 5, rsi 14, atr 10/i);
 assert.match(await a.voice('Show another exception'),/only one minimum/i);
 await a.voice('Use that exception');await a.voice('Undo voice edit');
 await preview(a,'gold 1h','add ema 20 then add rsi 14 then add atr 10');
});
test('When neither option fits, ask which one to repair and leave the other blocked',async t=>{
 const a=await comparing(t);
 await a.voice('Keep duration for RSI');
 assert.match(await a.voice('Compare one minute and four hours'),/none of those intervals/i);
 assert.match(await a.voice("Why won't that work?"),/which blocked option/i);
 assert.match(await a.voice('Explain the first option'),/exceed 500 bars/i);
 assert.match(await a.voice('Explain the second option'),/fractional bars/i);
 await a.voice('Use that exception');
 await preview(a,'silver 4h','add ema 5 then add rsi 14');
});
test('Dismissal, rule or target changes, draft changes and timeouts invalidate exception approval',async t=>{
 for(const command of ['Cancel that exception','Leave RSI unchanged','What about 15 minutes?','Add ATR 20','wait']){
  let now=Date.now();
  const a=await comparing(t,full,'4h',{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await a.voice('Keep duration for RSI');
  assert.match(await a.voice('What would have to change?'),/1 rule change/i);
  if(command==='wait')now+=30000;else await a.voice(command);
  assert.match(await a.voice('Use that exception'),/no exception|expired|changed|unsupported/i,command);
  await preview(a,'gold 1h',command==='Add ATR 20'?'add ema 20 then add rsi 14 then add atr 20':undefined);
 }
});
test('No exception is needed or selectable when the constraints fit',async t=>{
 const a=await comparing(t,full,'15m');
 await a.voice('Leave RSI unchanged');
 assert.match(await a.voice('What would have to change?'),/no exception is needed/i);
 assert.match(await a.voice('Use that exception'),/no exception/i);
 await a.voice('Use that mix');await preview(a,'gold 15m','add ema 80 then add rsi 14');
});
test('A direct follow-up on a failed exact conversion explains the implied duration requirement',async t=>{
 const a=await comparing(t);
 assert.match(await a.voice("Why won't that work?"),/1 rule change.*rsi 14.*fractional/i);
 await a.voice('Use that exception');
 await preview(a,'silver 4h','add ema 5 then add rsi 14');
});
test('Keep a numbered EMA fixed while finding another solution to an indicator collision',async t=>{
 const a=await comparing(t,'Set up Gold one hour with EMA20 and EMA80','15m');
 await a.voice('Keep duration for EMA20 but leave EMA80 unchanged');
 assert.match(await a.voice('What would have to change?'),/change the count to 320/i);
 assert.match(await a.voice("Don't change EMA80"),/locked.*ema 80 bar count/i);
 assert.match(await a.voice('Use that exception'),/no exception/i);
 const revised=await a.voice('What would have to change?');
 assert.match(revised,/keep 20 bars.*ema 20, ema 80/i);
 assert.doesNotMatch(revised,/choice 1 of 2|320/);
 await a.voice('Use that exception');await preview(a,'gold 15m','add ema 20 then add ema 80');
});
test('A duration conflict prompts a short answer and rules cannot be bypassed while waiting',async t=>{
 const a=await comparing(t);
 await a.voice('Keep duration for RSI');await a.voice('What would have to change?');
 assert.match(await a.voice("Don't change RSI"),/bar count or the duration/i);
 assert.match(await a.voice('Use that exception'),/still need/i);
 assert.match(await a.voice('The duration'),/locked.*rsi 14 duration.*30 minutes/i);
 assert.match(await a.voice('What would have to change?'),/no exception.*30 minutes/i);
 await a.voice('Use that alternative mix');await preview(a,'silver 30m','add ema 40 then add rsi 28');
});
test('A short bar count reply can revise an earlier rule while preserving siblings',async t=>{
 const a=await comparing(t);
 await a.voice('Keep duration for RSI');
 await a.voice('Do not change EMA or RSI');
 assert.match(await a.voice('Bar count'),/locked.*ema 20 bar count.*rsi 14 bar count/i);
 await a.voice('Use that mix');await preview(a,'silver 4h');
});
test('Unlocking leaves the original rule, undo restores its lock and clearing removes it',async t=>{
 const a=await comparing(t);
 await a.voice('Lock EMA and RSI');
 assert.match(await a.voice('Keep duration for EMA'),/unlock ema 20/i);
 await a.voice('Unlock EMA');
 assert.match(await a.voice('What rules are active?'),/ema 20 bar count, rsi 14 bar count locked/i);
 await a.voice('Undo the last mix rule');
 assert.match(await a.voice('What rules are active?'),/ema 20 bar count locked.*rsi 14 bar count locked/i);
 await a.voice('Clear the mix rules');
 assert.match(await a.voice('What rules are active?'),/no individual/i);
 await a.voice('Use that mix');await preview(a,'silver 4h','add ema 5 then add rsi 14');
});
test('Bad lock requests leave no partial pins and stale approval cannot apply them',async t=>{
 for(const phrase of ['Lock EMA and ATR','Lock EMA and clear drawings','Lock RSI and RSI','Lock the EMA rule']){
  const a=await comparing(t);
  await a.voice('Find the best mix');
  assert.match(await a.voice(phrase),/no mix selected/i,phrase);
  assert.match(await a.voice('What rules are active?'),/no individual/i);
  assert.match(await a.voice('Use that mix'),/no mix is ready/i);
  await preview(a,'gold 1h');
 }
});
test('Locking a rule on the rejected option keeps that timeframe as the subject',async t=>{
 const a=await comparing(t,full,'silver 15m');
 await a.voice('Keep duration for RSI');
 await a.voice('Compare four hours and 30 minutes');
 await a.voice('Explain the first option');
 assert.match(await a.voice('Lock the RSI rule'),/locked.*rsi 14 duration.*fractional/i);
 assert.match(await a.voice('What would have to change?'),/no exception.*4 hours/i);
 await a.voice('Unlock RSI');
 assert.match(await a.voice('What would have to change?'),/silver 4 hours.*fractional/i);
 await a.voice('Use that exception');await preview(a,'silver 4h','add ema 5 then add rsi 14');
});
const repeated='Set up gold one hour with EMA80 and RSI14 and EMA20';
async function whichEMA(t,command='Lock EMA',source=repeated,options={}){
 const a=await comparing(t,source,'silver 15m',options);
 assert.match(await a.voice(command),/which ema.*first.*ema 80.*second.*ema 20/i);
 return a;
}
test('Position counts only matching studies, while speed uses the original numeric periods',async t=>{
 for(const answer of ['The second one','the last EMA','the faster EMA','the shorter one','actually, twenty','digits two zero','EMA twenty']){
  const a=await whichEMA(t);
  assert.match(await a.voice(answer),/locked.*ema 20 bar count/i,answer);
  await a.voice('Use that mix');
  await preview(a,'silver 15m','add ema 320 then add rsi 56 then add ema 20');
 }
});
test('A spoken period or a slower study refers to the original, not the proposed period',async t=>{
 for(const answer of ['the 80','the slower one','first','period eighty']){
  const a=await whichEMA(t);
  assert.match(await a.voice(answer),/locked.*ema 80 bar count/i,answer);
  const rules=await a.voice('What rules are active?');
  assert.match(rules,/ema 80 bar count locked/i);
  assert.doesNotMatch(rules,/ema 20 bar count locked/i);
 }
});
test('Both and all expand within one family, and undo removes the group as one edit',async t=>{
 const a=await whichEMA(t);
 assert.match(await a.voice('Both of them'),/ema 80 bar count.*ema 20 bar count/i);
 await a.voice('Undo the last mix rule');
 assert.match(await a.voice('What rules are active?'),/no individual/i);
 const b=await whichEMA(t,'Lock EMA',repeated+' and EMA50');
 for(const reply of ['both','the faster one','fourth','RSI14','EMA 70','use that mix']){
  assert.match(await b.voice(reply),/which ema/i,reply);
 }
 assert.match(await b.voice('All of them'),/ema 80 bar count.*ema 20 bar count.*ema 50 bar count/i);
 await b.voice('Use that mix');
 await preview(b,'silver 15m','add ema 80 then add rsi 56 then add ema 20 then add ema 50');
});
test('A compound rule stays provisional until the family is identified',async t=>{
 const a=await whichEMA(t,'Lock RSI and EMA');
 assert.match(await a.voice('What rules are active?'),/no individual/i);
 assert.match(await a.voice('The second EMA'),/rsi 14 bar count.*ema 20 bar count/i);
 await a.voice('Use that mix');
 await preview(a,'silver 15m','add ema 320 then add rsi 14 then add ema 20');
});
test('Discarding an unfinished rule keeps previous locks and the original draft',async t=>{
 const a=await comparing(t,repeated,'15m');
 await a.voice('Lock RSI');await a.voice('Lock EMA');
 assert.match(await a.voice('Cancel that lock'),/dropped/i);
 assert.match(await a.voice('What rules are active?'),/rsi 14 bar count locked/i);
 assert.match(await a.voice('Use that mix'),/no mix is ready/i);
 await preview(a,'gold 1h','add ema 80 then add rsi 14 then add ema 20');
});
test('A short number for a repeated family cannot fill the unfinished sibling indicator',async t=>{
 const a=await whichEMA(t,'Lock EMA',repeated.replace('RSI14','RSI'));
 assert.match(await a.voice('30'),/which ema/i);
 assert.match(await a.voice('twenty'),/locked.*ema 20/i);
 assert.match(await a.voice('Use that mix'),/which period/i);
 await a.voice('14');await preview(a,'silver 15m','add ema 320 then add rsi 14 then add ema 20');
});
test('A short choice retains the original comparison deadline',async t=>{
 let now=Date.now();
 const a=await whichEMA(t,'Lock EMA',repeated,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 now+=30000;
 assert.match(await a.voice('the second one'),/expired/i);
 await preview(a,'gold 1h','add ema 80 then add rsi 14 then add ema 20');
});
test('Direct ordinal and speed references avoid a clarification round trip',async t=>{
 const a=await comparing(t,repeated,'silver 15m');
 assert.match(await a.voice('Lock the second EMA'),/locked.*ema 20 bar count/i);
 assert.match(await a.voice('Unlock the faster EMA'),/unlocked/i);
 assert.match(await a.voice('Keep duration for the slower EMA but leave the second EMA unchanged'),/ema 80 to 320.*bar counts.*ema 20/i);
 await a.voice('Use that mix');
 await preview(a,'silver 15m','add ema 320 then add rsi 56 then add ema 20');
});
test('Invalid direct positions cannot silently fall back to the sole matching indicator',async t=>{
 const a=await comparing(t,repeated,'silver 15m');
 for(const phrase of ['Lock the second RSI','Lock the fastest HMA','Lock the last SMA']){
  assert.match(await a.voice(phrase),/no mix selected/i);
  assert.match(await a.voice('What rules are active?'),/no individual/i);
 }
 await preview(a,'gold 1h','add ema 80 then add rsi 14 then add ema 20');
});
const samePeriod='Set up gold one hour with EMA80 and RSI80 and EMA20';
test('A direct period-only lock targets the source period even when a different EMA would convert to 80',async t=>{
 for(const phrase of ["Don't change the 80","Don’t change the eighty",'Lock digits eight zero','Lock the 80 period exponential moving average']){
  const a=await comparing(t,repeated,'silver 15m');
  assert.match(await a.voice(phrase),/locked.*ema 80 bar count/i,phrase);
  assert.doesNotMatch(await a.voice('What rules are active'),/ema 20 bar count/i);
  await a.voice('Use that mix');await preview(a,'silver 15m','add ema 80 then add rsi 56 then add ema 20');
 }
});
test('A repeated period requires a family or position, with no silent choice by speed',async t=>{
 for(const reply of ['R S I','RSI','the relative strength index','the second one','RSI 80']){
  const a=await comparing(t,samePeriod,'silver 15m');
  assert.match(await a.voice("Don't change the 80"),/which indicator at 80.*ema 80.*rsi 80/i);
  for(const bad of ['the faster one','ATR','80','EMA20','use that mix']){
   assert.match(await a.voice(bad),/which indicator at 80/i,bad);
  }
  assert.match(await a.voice(reply),/locked.*rsi 80 bar count/i,reply);
  await a.voice('Use that mix');await preview(a,'silver 15m','add ema 320 then add rsi 80 then add ema 80');
 }
});
test('A restated period-only command stays in the requested family and retains sibling rules',async t=>{
 const a=await whichEMA(t,'Lock RSI and EMA');
 assert.match(await a.voice("Don't change the 14"),/which ema/i);
 assert.match(await a.voice('What rules are active'),/no individual/i);
 assert.match(await a.voice("Don't change the 80"),/locked.*rsi 14.*ema 80/i);
 await a.voice('Use that mix');await preview(a,'silver 15m','add ema 80 then add rsi 14 then add ema 20');
});
test('A shared-period group can be locked together and unlocked by choosing a name',async t=>{
 const a=await comparing(t,samePeriod,'silver 15m');
 await a.voice('Lock 80');
 assert.match(await a.voice('Both indicators'),/locked.*ema 80.*rsi 80/i);
 await a.voice('Unlock eighty');
 await a.voice('Exponential moving average');
 const rules=await a.voice('What rules are active');
 assert.match(rules,/rsi 80 bar count locked/i);
 assert.doesNotMatch(rules,/ema 80 bar count locked/i);
});
test('Unmatched periods and mixed actions leave the original draft unchanged',async t=>{
 const a=await comparing(t,repeated,'silver 15m');
 for(const phrase of ['Lock the 320','Lock 80 then clear drawings','Lock 80 and 999','Lock zero']){
  assert.match(await a.voice(phrase),/no mix selected/i,phrase);
  assert.match(await a.voice('What rules are active'),/no individual/i);
 }
 await preview(a,'gold 1h','add ema 80 then add rsi 14 then add ema 20');
});
test('A possible eighty mishearing requires explicit clarification and a separate family choice',async t=>{
 for(const phrase of ["Don't change the AT",'Lock the AD.']){
  const a=await comparing(t,samePeriod,'silver 15m');
  assert.match(await a.voice(phrase),/did you mean period 80/i);
  for(const reply of ['yes','use that mix','use that exception']){
   assert.match(await a.voice(reply),/confirm the period/i);
  }
  assert.match(await a.voice('What rules are active'),/no individual/i);
  assert.match(await a.voice('Confirm the period'),/which indicator at 80/i);
  assert.match(await a.voice('relative strength index'),/rsi 80 bar count/i);
  await a.voice('Use that mix');await preview(a,'silver 15m','add ema 320 then add rsi 80 then add ema 80');
 }
});
test('No automatic eighty suggestion for an unrelated draft or an explicit ATR request',async t=>{
 const a=await comparing(t,full,'15m');
 assert.match(await a.voice('Lock the AT'),/missed the indicator/i);
 await preview(a,'gold 1h');
 const b=await comparing(t,'Set up gold 1 hour with ATR14 and EMA80','15m');
 assert.match(await b.voice('Lock ATR'),/atr 14 bar count/i);
 await b.voice('Use that mix');await preview(b,'gold 15m','add atr 14 then add ema 320');
});
test('A mishearing can be corrected to another period, cancelled, or discarded',async t=>{
 const a=await comparing(t,repeated,'15m');
 await a.voice('Lock the AD');
 assert.match(await a.voice('No, EMA twenty'),/ema 20 bar count/i);
 await a.voice('Use that mix');await preview(a,'gold 15m','add ema 320 then add rsi 56 then add ema 20');
 const b=await comparing(t,repeated,'15m');await b.voice('Lock the AT');
 assert.match(await b.voice('Cancel that lock'),/dropped/i);
 assert.match(await b.voice('What rules are active'),/no individual/i);
 await b.voice('Lock the AD');
 assert.match(await b.voice('Discard voice setup'),/draft cleared/i);
 assert.deepEqual(b.asked,[]);
});
test('A mid-sentence correction overrides the first number even with ASR sentence breaks',async t=>{
 for(const phrase of ['Lock the 80, sorry, I meant the 20','Lock the 80. Sorry. I meant the 20.', 'Lock the AT, sorry, I meant the 20.']){
  const a=await comparing(t,repeated,'silver 15m');
  assert.match(await a.voice(phrase),/locked.*ema 20 bar count/i,phrase);
  assert.doesNotMatch(await a.voice('What rules are active'),/ema 80/i);
  await a.voice('Use that mix');await preview(a,'silver 15m','add ema 320 then add rsi 56 then add ema 20');
 }
});
test('A repaired final period preserves its family and composite siblings even when the number is shared',async t=>{
 const a=await comparing(t,repeated.replace('RSI14','RSI20'),'15m');
 assert.match(await a.voice('Lock RSI and EMA 80, I mean 20'),/locked.*rsi 20 bar count.*ema 20 bar count/i);
 await a.voice('Use that mix');await preview(a,'gold 15m','add ema 320 then add rsi 20 then add ema 20');
});
test('Repair an ordinal in list context or the full draft',async t=>{
 for(const family of [true,false]){
  const a=await comparing(t,repeated,'15m');
  if(family)await a.voice('Lock EMA');
  assert.match(await a.voice('Lock the first one. Actually the second one.'),family?/locked.*ema 20 bar count/i:/locked.*rsi 14 bar count/i);
 }
});
test('A speaker who pauses after I meant can finish before the compound request takes effect',async t=>{
 const a=await comparing(t,repeated,'15m');
 assert.match(await a.voice('Lock RSI and EMA 80, sorry I meant'),/which indicator/i);
 assert.match(await a.voice('Use that mix'),/finish the correction/i);
 assert.match(await a.voice('What rules are active'),/no individual/i);
 assert.match(await a.voice('twenty'),/locked.*rsi 14 bar count.*ema 20 bar count/i);
 await a.voice('Use that mix');await preview(a,'gold 15m','add ema 320 then add rsi 14 then add ema 20');
});
test('A correction in the next turn replaces the previous edit and undo restores the earlier locks',async t=>{
 const a=await comparing(t,repeated,'15m');
 await a.voice('Lock RSI');await a.voice('Lock EMA80');
 assert.match(await a.voice('No. I meant 20.'),/rsi 14 bar count.*ema 20 bar count/i);
 assert.doesNotMatch(await a.voice('What rules are active'),/ema 80/i);
 await a.voice('Undo the last mix rule');
 const rules=await a.voice('What rules are active');
 assert.match(rules,/rsi 14 bar count locked/i);assert.doesNotMatch(rules,/ema/i);
});
test('Changing to a shared period in the next turn waits for disambiguation before replacing the lock',async t=>{
 const a=await comparing(t,samePeriod,'15m');
 await a.voice('Lock the 20');
 assert.match(await a.voice('No, I meant the 80'),/which indicator at 80/i);
 assert.match(await a.voice('What rules are active'),/ema 20 bar count locked/i);
 await a.voice('RSI');
 const rules=await a.voice('What rules are active');
 assert.match(rules,/rsi 80 bar count locked/i);assert.doesNotMatch(rules,/ema 20/i);
});
test('Unclear action or malformed correction cannot approve the preceding mix',async t=>{
 for(const phrase of ['Log the AT, sorry, I meant the 20.', 'Look our SINDM-A80, I mean 20.', 'Lock EMA80, I meant 20 then clear drawings']){
  const a=await comparing(t,repeated,'15m');
  await a.voice('Find the best mix');
  assert.match(await a.voice(phrase),/no (mix|proposal) selected/i);
  assert.match(await a.voice('Use that mix'),/no (mix|proposal)/i);
  await preview(a,'gold 1h','add ema 80 then add rsi 14 then add ema 20');
 }
});
function shortInput(a,{manual=false,steady=false,length=8}={}){
 a.scheduled.get(260)?.();a.spoken.length=0;
 for(let i=0;i<30;i++)a.feed(.001,33);
 for(let i=0;i<length;i++){
  const x=steady?700:[540,810,1090,970,720,810,690,520,740][i];
  a.feed(x/32768,x);
 }
 if(manual)a.elements.find(e=>e.dataset.action==='send').onclick();
 else for(let i=0;i<30;i++)a.feed(.001,33);
}
async function brief(a,text,options){
 const n=a.requests.length;shortInput(a,options);
 assert.equal(a.requests.length,n+1,text);
 a.requests.at(-1).finish(text);await a.flush();
 return a.spoken.join(' ');
}
test('Short position replies identify a repeated indicator in manual and automatic capture',async t=>{
 for(const manual of [false,true])for(const length of [8,9]){
  const a=await whichEMA(t,'Lock EMA',repeated,{frameSize:320});
  assert.match(await brief(a,'Second.',{length,manual}),/locked.*ema 20 bar count/i);
  await a.voice('Use that mix');await preview(a,'silver 15m','add ema 320 then add rsi 56 then add ema 20');
 }
});
test('Short answers can resolve the period then the family in two turns',async t=>{
 const a=await comparing(t,samePeriod,'15m',{frameSize:320});
 await a.voice('Lock the AT');
 assert.match(await brief(a,'Eighty'),/which indicator at 80/i);
 assert.match(await brief(a,'RSI.'),/locked.*rsi 80/i);
 await a.voice('Use that mix');await preview(a,'gold 15m','add ema 320 then add rsi 80 then add ema 80');
});
test('A short reply for a rule cannot also fill the neighboring missing period',async t=>{
 const a=await whichEMA(t,'Lock EMA',repeated.replace('RSI14','RSI'),{frameSize:320});
 assert.match(await brief(a,'30'),/which ema/i);
 assert.match(await brief(a,'20'),/locked.*ema 20/i);
 await a.voice('Use that mix');await a.voice('14');
 await preview(a,'silver 15m','add ema 320 then add rsi 14 then add ema 20');
});
test('Brief answers can name and complete an unclear study in either order',async t=>{
 for(const words of [['EMA','20'],['twenty','E M A']]){
  const a=await call(t,{frameSize:320});await a.voice(uncertain);
  assert.match(await brief(a,words[0]),/which (indicator|period)/i);
  assert.match(await brief(a,words[1]),/draft started/i);
  await preview(a,'gold 1h');
 }
});
test('Short replies cannot approve, save, change multiple rules or run commands',async t=>{
 const a=await whichEMA(t,'Lock EMA',repeated,{frameSize:320});
 for(const text of ['Yes','Approve drawing','Use that mix','both','20 then clear drawings','[noise]','remember this correction']){
  assert.match(await brief(a,text),/which ema/i,text);
  assert.deepEqual(a.asked,[]);
 }
 assert.match(await brief(a,'first'),/locked.*ema 80/i);
});
test('Steady noise, 140 ms sounds and replies outside a narrow question stay local',async t=>{
 const a=await comparing(t,repeated,'15m',{frameSize:320});
 shortInput(a);assert.equal(a.requests.length,2);
 await a.voice('Lock EMA');
 shortInput(a,{steady:true});shortInput(a,{length:7});assert.equal(a.requests.length,3);
 assert.match(await brief(a,'first'),/locked.*ema 80/i);
});
test('A short answer arriving after the panel changes cannot update the comparison',async t=>{
 const state={ready:true,market:'xau',frame:'1h',layout:2,activeChart:1};
 const a=await whichEMA(t,'Lock EMA',repeated,{frameSize:320,speechChart:()=>state});
 shortInput(a);state.activeChart=2;
 a.requests.at(-1).finish('second');await a.flush();
 assert.match(a.spoken.join(' '),/question or chart changed/i);
 assert.match(await a.voice('What rules are active'),/no individual/i);
});
test('Short corrections finish a suspended request without touching earlier rules',async t=>{
 const a=await comparing(t,repeated,'15m',{frameSize:320});
 await a.voice('Lock RSI and EMA 80, sorry I meant');
 assert.match(await brief(a,'20'),/locked.*rsi 14.*ema 20/i);
 await a.voice('Use that mix');await preview(a,'gold 15m','add ema 320 then add rsi 14 then add ema 20');
});
test('A brief metric reply resolves a protected duration question without accepting an exception',async t=>{
 const a=await comparing(t,full,'silver 4h',{frameSize:320});
 await a.voice('Keep duration for RSI');
 await a.voice('Lock RSI');
 assert.match(await brief(a,'Duration'),/locked.*rsi 14 duration/i);
 assert.deepEqual(a.asked,[]);
 assert.match(await a.voice('What would have to change?'),/no exception/i);
});
test('A reply transcribed after the comparison deadline cannot commit a rule',async t=>{
 let now=Date.now();
 const a=await whichEMA(t,'Lock EMA',repeated,{frameSize:320,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 now+=29000;shortInput(a);assert.equal(a.requests.length,4);
 now+=1000;a.requests.at(-1).finish('second');await a.flush();
 assert.match(a.spoken.join(' '),/question or chart changed/i);
 await preview(a,'gold 1h','add ema 80 then add rsi 14 then add ema 20');
});
