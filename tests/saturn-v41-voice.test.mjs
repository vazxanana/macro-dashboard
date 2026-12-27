import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {talk35} from './helpers/talk.mjs';
const {echo}=createRequire(import.meta.url)('../assets/companion-live.js');

test('Speaker readbacks match compact symbols, separated currencies and spoken timeframes',()=>{
 for(const [heard,said] of [
  ['Show EURUSD on 15m','Show euro dollar on 15 minutes.'],
  ['Show GBP/USD H1','Show pound dollar on the one-hour chart.'],
  ['Show Nasdaq one hundred thirty minutes','Show NAS100 M30'],
  ['Show XAGUSD four hours','Show silver on 4h'],
  ['Show XAU/USD 5m','Show gold on five minutes']
 ])assert.equal(echo(heard,said),true,heard);
});
test('Similar sounding single-chart corrections survive the general echo threshold',()=>{
 const original='Show euro dollar on the fifteen minute chart.';
 for(const heard of ['Show euro dollar on the thirty minute chart','Show pound dollar on the fifteen minute chart'])
  assert.equal(echo(heard,original),false);
 assert.equal(echo('Show gold on 15 minutes then approve drawing','Show gold on 15 minutes then approve drawing.'),true);
});
test('Talk drops a compressed echo before forwarding the next corrected request intact',async t=>{
 for(const correction of ['Show euro dollar on 30 minutes','Show pound dollar on 15 minutes']){
  const p=await talk35(false,{frameSize:320});t.after(()=>p.live.dispose());
  p.live.reply('Show EURUSD on 15m.');
  await p.voice('Show EURUSD on 15m');
  assert.deepEqual(p.asked,[]);
  await p.voice(correction);
  assert.deepEqual(p.asked,[correction]);
 }
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const avatar=readFileSync(new URL('../assets/companion-avatar.js',import.meta.url),'utf8');
function setup(window){
 window.window=window;
 runInNewContext(avatar.replace('function spokenBrief(value){','window.brief=spokenBrief;function spokenBrief(value){'),{window});
}
test('Lowercase draft symbols are voiced while previews retain their exact chart identifiers',async t=>{
 for(const [market,label] of [['eurusd','euro dollar'],['gbpusd','pound dollar'],['nas100','Nasdaq 100']]){
  const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up '+market+' 1h with EMA twenty'),new RegExp(label,'i'));
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show '+market+' 1h then add ema 20']);
 }
});
test('Voice brief and Talk distinguish the index from its futures shorthand',async t=>{
 const w={};setup(w);
 const reply='Compare NAS100 with NQ and SPX500.';
 const expected='Compare Nasdaq 100 with N Q and S and P 500.';
 assert.equal(w.brief(reply),expected);
 assert.equal(w.brief('EUR/USD, gbpusd and XAGUSD.'),'euro dollar, pound dollar and silver against the dollar.');
 assert.equal(w.AureumCompanionAvatar.pronounceMarkets('nas100.csv @eurusd EURUSD2 GBPUSD/foo'),'nas100.csv @eurusd EURUSD2 GBPUSD/foo');
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 p.live.reply(reply);
 assert.equal(p.spoken.join(' '),expected);
});
test('Period ladders are read as lists without splitting decimals or malformed fragments',async t=>{
 const w={};setup(w);
 const reply='Compare EMA 20/50/200 with RSI 7/14.';
 const expected='Compare E M A 20, 50 and 200 with R S I 7 and 14.';
 assert.equal(w.brief(reply),expected);
 for(const tail of ['20/50.5','20/50/','20/50ms','20/0','20/50/2026','1/2/3/4/5/6/7/8/9']){
  assert.equal(w.brief('EMA '+tail),'E M A '+tail);
 }
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 p.live.reply(reply);
 assert.equal(p.spoken.join(' '),expected);
});
test('Spoken pairs survive a paused correction and preserve the requested interval',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up euro dollar one hour');
 p.scheduled.get(2300)();await p.flush();
 assert.match(await p.voice('Actually pound dollar'),/pound dollar one hour/i);
 assert.match(await p.voice('EMA twenty'),/draft started/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gbpusd 1h then add ema 20']);
});
test('Uncertain market holds the full list until a named choice, then checks the study',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up euro dollar or pound dollar fifteen minutes with Emma twenty and RSI fourteen'),/which market/i);
 for(const invalid of ['Gold','Pound','EUR/USD then approve drawing','Repeat the question']){
  assert.match(await p.voice(invalid),/which market/i);
 }
 assert.match(await p.voice('E U R U S D'),/did you mean/i);
 assert.match(await p.voice('E M A'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show eurusd 15m then add ema 20 then add rsi 14']);
});
test('A missing market is requested before any draft and follow-ups keep the original deadline',async t=>{
 for(const elapsed of [29999,30000]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up one hour with RSI and EMA twenty'),/which market/i);
  now+=29000;
  assert.match(await p.voice('Silver'),/which period/i);
  now=1000+elapsed;
  assert.match(await p.voice('Fourteen'),elapsed===30000?/expired/i:/draft started/i);
  assert.deepEqual(p.asked,[]);
  if(elapsed<30000){
   await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add rsi 14 then add ema 20']);
  }
 }
});
test('An invalid market or extra action cannot create a market choice',async t=>{
 for(const target of ['euro 1h','gold or silver 1h then approve drawing','unknown 1h','gold or gold 1h']){
  const p=await talk35();t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up '+target+' with EMA twenty'),/couldn’t verify/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Market and timeframe resolve in one reply without replacing an explicit constraint',async t=>{
 for(const interval of ['',' fifteen minutes',' fifteen minutes or one hour']){
  const p=await talk35();t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up gold or silver'+interval+' with EMA twenty'),/which market/i);
  for(const bad of ['Oil fifteen minutes','Silver 15m then approve drawing',...(interval?['Silver four hours']:[])]){
   assert.match(await p.voice(bad),/which market/i);
  }
  assert.match(await p.voice('Silver fifteen minutes'),/draft started/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20']);
 }
});
async function marketPanel(t,changes={}){
 const state={ready:true,market:'silver',frame:'15m',activeChart:1,layout:2,...changes};
 const p=await talk35(false,{chartState:()=>state,speechChart:()=>state,frameSize:320});
 t.after(()=>p.live.dispose());
 return {p,state};
}
test('Current chart fills both market and interval and stays bound through a period question',async t=>{
 for(const moved of [true,false]){
  const {p,state}=await marketPanel(t);
  assert.match(await p.voice('Set up gold or silver with EMA twenty and RSI'),/which market/i);
  assert.match(await p.voice('Use this chart'),/which period/i);
  if(moved)state.activeChart=2;
  assert.match(await p.voice('Fourteen'),moved?/changed|expired|unavailable/i:/draft started/i);
  assert.deepEqual(p.asked,[]);
  if(!moved){
   await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14']);
  }
 }
});
test('Current chart refuses mismatched markets, timeframes and a panel switch during transcription',async t=>{
 for(const change of [{market:'oil'},{frame:'1h'},{}]){
  const {p,state}=await marketPanel(t,change);
  await p.voice('Set up gold or silver 15m with EMA twenty');
  p.scheduled.get(260)?.();p.spoken.length=0;p.speak();
  if(!Object.keys(change).length)state.activeChart=2;
  p.requests.at(-1).finish('Use this chart');await p.flush();
  assert.match(p.spoken.join(' '),/which market/i);
  assert.match(await p.voice('Gold 15m'),/draft started/i);
  assert.deepEqual(p.asked,[]);
 }
});
async function saveHourly(t,options={}){
 const p=await talk35(false,options);t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA twenty and RSI fourteen and level 2500');
 assert.match(await p.voice('Save voice study goal'),/saved indicator/i);
 await p.voice('Discard voice setup');
 return p;
}
test('Saved transfer compares durations before a market is chosen and recovers from fractional bars',async t=>{
 const p=await saveHourly(t);
 assert.match(await p.voice('Set up fifteen minutes or four hours with my saved studies and ATR ten'),/which market/i);
 assert.match(await p.voice('Compare those intervals'),/ema 80.*rsi 56.*fractional.*which market/i);
 assert.match(await p.voice('Silver four hours keeping duration'),/fractional/i);
 assert.match(await p.voice('Silver fifteen minutes keeping duration'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add rsi 56 then add atr 10']);
});
test('Saved transfer combines market and bar convention without duplicating extras',async t=>{
 const p=await saveHourly(t);
 assert.match(await p.voice('Set up gold or silver 15m with my saved studies and EMA eighty'),/which market/i);
 assert.match(await p.voice('Silver keeping duration'),/repeated/i);
 assert.match(await p.voice('Silver keeping bar counts'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14 then add ema 80']);
});
test('Saved transfer retains panel identity and the original deadline through conversion',async t=>{
 for(const mode of ['move','expire','stable']){
  let now=1000;
  const chart={ready:true,market:'silver',frame:'15m',layout:2,activeChart:1};
  const p=await saveHourly(t,{chartState:()=>chart,speechChart:()=>chart,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  assert.match(await p.voice('Set up gold or silver with my saved studies'),/which market/i);
  now+=29000;
  assert.match(await p.voice('Use this chart'),/keep duration/i);
  if(mode==='move')chart.activeChart=2;
  if(mode==='expire')now+=1000;
  assert.match(await p.voice('Keep duration'),mode==='stable'?/draft started/i:/changed|expired/i);
  assert.deepEqual(p.asked,[]);
  if(mode==='stable'){
   await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add rsi 56']);
  }
 }
});
async function workPlan(t,indicators=['ema 20','rsi 56']){
 const chart={ready:true,market:'silver',frame:'15m',layout:2,activeChart:1,indicators};
 const p=await saveHourly(t,{chartState:()=>chart,speechChart:()=>chart});
 assert.match(await p.voice('Set up gold or silver 15m with my saved studies and ATR ten'),/which market/i);
 return {chart,p};
}
test('Fewest additions mixes saved conventions to reuse visible studies and previews only the gap',async t=>{
 const {p}=await workPlan(t);
 assert.match(await p.voice('Which setup needs the fewest additions'),/reuse ema 20, rsi 56.*add atr 10.*1 of 2/i);
 assert.match(await p.voice('Draft that setup'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add atr 10']);
});
test('Fewest additions rechecks the legend before both draft and preview',async t=>{
 for(const draft of [true,false]){
  const {chart,p}=await workPlan(t);
  await p.voice('Which setup needs the fewest additions');
  if(draft)assert.match(await p.voice('Draft that setup'),/draft started/i);
  chart.indicators=['ema 80','rsi 56'];
  assert.match(await p.voice(draft?'Preview it':'Draft that setup'),draft?/unavailable/i:/compare additions again/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Fewest additions distinguishes a complete chart from incomplete or crowded legends',async t=>{
 for(const [items,expected] of [[['ema 20','rsi 56','atr 10'],/already covers/i],[['ema 20','ema 20'],/can’t verify/i],
  [Array.from({length:11},(_,i)=>'sma '+(1+i)),/no combination fits/i]]){
  const {p}=await workPlan(t,items);
  assert.match(await p.voice('Which setup needs the fewest additions'),expected);
  assert.deepEqual(p.asked,[]);
 }
});
test('Recommendation explains the changed time span and preserves the original gap draft',async t=>{
 const {p}=await workPlan(t);
 await p.voice('Which setup needs the fewest additions');
 assert.match(await p.voice('Why that setup?'),/ema 20 goes from 1200 to 300 chart minutes/i);
 assert.match(await p.voice('Draft that setup'),/draft started/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add atr 10']);
});
test('Recommendation compares the exact alternative and requires a distinct choice for the draft',async t=>{
 for(const exact of [true,false]){
  const {p}=await workPlan(t);
  await p.voice('Which setup needs the fewest additions');
  assert.match(await p.voice('What if I keep every duration?'),/2 additions instead of 1.*ema 80.*atr 10/i);
  assert.match(await p.voice('Draft that setup'),/which draft/i);
  assert.match(await p.voice(exact?'Exact version':'Minimum'),/draft started/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add '+(exact?'ema 80 then add ':'')+'atr 10']);
 }
});
test('Recommendation stays conditional on chart identity, exact capacity and fresh comparison',async t=>{
 const {p,chart}=await workPlan(t,['ema 20','rsi 56',...Array.from({length:8},(_,i)=>'sma '+(i+1))]);
 await p.voice('Which setup needs the fewest additions');
 assert.match(await p.voice('What if I keep every duration'),/1 more free/i);
 chart.indicators.pop();
 assert.match(await p.voice('Why that setup'),/compare additions again/i);
 assert.match(await p.voice('Draft the exact version'),/compare additions again/i);
 assert.deepEqual(p.asked,[]);
});
test('Plan constraints protect one duration even when the unmodified chart needs no additions',async t=>{
 const {p}=await workPlan(t,['ema 20','rsi 14','atr 10',...Array.from({length:7},(_,i)=>'sma '+(i+1))]);
 assert.match(await p.voice('Which setup needs the fewest additions'),/no additions/i);
 assert.match(await p.voice('Keep the duration of EMA twenty'),/protected.*ema 20.*add ema 80/i);
 assert.match(await p.voice('Also keep duration of RSI fourteen'),/short by 1.*unchanged/i);
 assert.match(await p.voice('Draft that setup'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80']);
});
test('Plan constraints reserve room across alternatives and undo restores the previous comparison limits',async t=>{
 const {p}=await workPlan(t);
 await p.voice('Which setup needs the fewest additions');
 assert.match(await p.voice('Leave eight slots free'),/reserved slots: 8/i);
 assert.match(await p.voice('What if I keep every duration'),/1 more free/i);
 assert.match(await p.voice('Keep duration of EMA twenty'),/short by 1/i);
 assert.match(await p.voice('Undo that constraint'),/add atr 10/i);
 assert.match(await p.voice('What if I keep every duration'),/2 additions instead of 1/i);
 assert.match(await p.voice('Keep duration of EMA twenty'),/add ema 80/i);
 assert.match(await p.voice('Undo that constraint'),/add atr 10/i);
 assert.match(await p.voice('Draft the exact version'),/compare the cost/i);
 assert.match(await p.voice('Draft that setup'),/draft started/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add atr 10']);
});
test('Plan constraints cannot be undone on a different legend without recomputing',async t=>{
 const {p,chart}=await workPlan(t);
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Keep duration of EMA twenty');
 chart.indicators.push('wma 40');
 assert.match(await p.voice('Undo that constraint'),/compare additions again/i);
 assert.match(await p.voice('Draft that setup'),/compare additions again/i);
 assert.match(await p.voice('Which setup needs the fewest additions'),/protected durations/i);
 assert.deepEqual(p.asked,[]);
});
test('Capacity recovery repeats the offered compromise and keeps the new duration when accepted',async t=>{
 const {p}=await workPlan(t);
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Leave eight slots free');
 const offer=await p.voice('Keep duration of EMA twenty');
 assert.match(offer,/short by 1.*leave 7 slots free/i);
 assert.equal(await p.voice('Repeat that'),offer);
 assert.match(await p.voice('Use the smaller reserve'),/protected durations for ema 20.*reserved slots: 7.*add ema 80/i);
 assert.match(await p.voice('Draft that setup'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add atr 10']);
});
test('Capacity recovery offers a duration swap when there is no room left',async t=>{
 const {p}=await workPlan(t,['ema 20','rsi 14','atr 10',...Array.from({length:7},(_,i)=>'sma '+(i+1))]);
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Keep duration of EMA twenty');
 assert.match(await p.voice('Also keep duration of RSI fourteen'),/allow ema 20.*different span/i);
 assert.match(await p.voice('Release the duration of EMA 20'),/protected durations for rsi 14.*add rsi 56/i);
 assert.match(await p.voice('Undo that constraint'),/protected durations for ema 20.*add ema 80/i);
 assert.deepEqual(p.asked,[]);
});
test('Capacity recovery refuses an old compromise after a chart change or another request',async t=>{
 for(const changed of [true,false]){
  const {chart,p}=await workPlan(t);
  await p.voice('Which setup needs the fewest additions');
  await p.voice('Leave eight slots free');
  await p.voice('Keep duration of EMA twenty');
  if(changed)chart.indicators[0]='ema 80';
  else await p.voice('Why that setup');
  assert.match(await p.voice('Use the smaller reserve'),/compare additions again|couldn’t verify/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Repair ranking follows the latest objective and carries only a unique choice into the draft',async t=>{
 for(const room of [true,false]){
  const {p}=await workPlan(t);
  await p.voice('Which setup needs the fewest additions');
  await p.voice('Keep duration of EMA twenty');
  assert.match(await p.voice('Leave eight slots free'),/leave 7 slots free.*allow ema 20/i);
  assert.match(await p.voice('Use that one'),/specific choice/i);
  assert.match(await p.voice('Which keeps the most durations'),/7 slots free.*2 of 2.*0 chart minutes/i);
  const best=await p.voice(room?'Which leaves more room':'Which changes the least time');
  assert.match(best,room?/allow ema 20.*8 slots free.*1 of 2.*900 chart minutes/i:/7 slots free.*2 of 2/i);
  assert.equal(await p.voice('Repeat that'),best);
  assert.match(await p.voice('Use that one'),room?/reserved slots: 8/i:/reserved slots: 7/i);
  assert.match(await p.voice('Draft that setup'),/draft started/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add '+(room?'':'ema 80 then add ')+'atr 10']);
 }
});
test('Repair ranking drops an earlier winner when two relaxations tie for room',async t=>{
 const {p}=await workPlan(t,['ema 20','rsi 14','atr 10']);
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Keep duration of EMA twenty');
 await p.voice('Keep duration of RSI fourteen');
 assert.match(await p.voice('Leave seven slots free'),/short by 1/i);
 assert.match(await p.voice('Which keeps the most durations'),/2 of 2/i);
 assert.match(await p.voice('Which leaves more room'),/tie.*ema 20.*rsi 14/i);
 assert.match(await p.voice('Use that one'),/specific choice/i);
 assert.match(await p.voice('Release the duration of RSI fourteen'),/add ema 80/i);
 assert.deepEqual(p.asked,[]);
});
test('Repair ranking rejects a changed legend after a unique choice was discussed',async t=>{
 const {p,chart}=await workPlan(t);
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Keep duration of EMA twenty');
 await p.voice('Leave eight slots free');
 await p.voice('Which leaves more room');
 chart.indicators[0]='ema 80';
 assert.match(await p.voice('Use that one'),/compare additions again/i);
 assert.deepEqual(p.asked,[]);
});
test('Repair ranking breaks equal duration counts by total absolute change when requested',async t=>{
 const chart={ready:true,market:'silver',frame:'15m',activeChart:1,layout:2,
  indicators:['ema 20','rsi 14','atr 10',...Array.from({length:6},(_,i)=>'sma '+(i+1))]};
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart});t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with EMA twenty and RSI fourteen and ATR ten');
 await p.voice('Save voice study goal');await p.voice('Discard voice setup');
 await p.voice('Set up gold or silver 15m with my saved studies');
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Keep duration of EMA twenty');
 await p.voice('Keep duration of RSI fourteen');
 assert.match(await p.voice('Keep duration of ATR ten'),/short by 1/i);
 assert.match(await p.voice('Which keeps the most durations'),/tie/i);
 assert.match(await p.voice('Which changes the least time'),/allow rsi 14.*630 chart minutes/i);
 assert.match(await p.voice('Use that one'),/add ema 80, atr 40/i);
 await p.voice('Draft that setup');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add atr 40']);
});
async function raiseConflict(p){
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Keep duration of EMA twenty');
 return p.voice('Leave eight slots free');
}
test('Chart priority memory proactively compares new conflicts only after opt-in and clears at call end',async t=>{
 const {p}=await workPlan(t);
 await raiseConflict(p);
 await p.voice('Which leaves more room');
 assert.match(await p.voice('Remember that priority'),/this call.*more free slots/i);
 await p.voice('Discard voice setup');
 await p.voice('Set up gold or silver 15m with my saved studies and ATR ten');
 assert.match(await raiseConflict(p),/using your priorities.*8 slots free.*unchanged/i);
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('Use that one'),/reserved slots: 8/i);
 p.live.end();await p.start();
 assert.match(await p.voice('Review chart priorities'),/no chart priorities/i);
});
test('Chart priority memory forget clears both automatic preference and pending choice',async t=>{
 const {p}=await workPlan(t);
 await raiseConflict(p);
 await p.voice('Which keeps the most durations');
 await p.voice('Remember that priority');
 assert.match(await p.voice('Review chart priorities'),/more unchanged durations/i);
 await p.voice('Forget chart priorities');
 assert.match(await p.voice('Use that one'),/specific choice/i);
 assert.deepEqual(p.asked,[]);
});
test('Chart priority memory resolves ties only within the winning group and recalls priority order',async t=>{
 const {p}=await workPlan(t,['ema 20','rsi 14','atr 10']);
 await p.voice('Which setup needs the fewest additions');
 await p.voice('Keep duration of EMA twenty');
 await p.voice('Keep duration of RSI fourteen');
 await p.voice('Leave seven slots free');
 assert.match(await p.voice('Which leaves more room'),/tie/i);
 assert.match(await p.voice('Break ties by total time change'),/allow rsi 14.*630 chart minutes/i);
 assert.match(await p.voice('Remember that priority'),/more free slots.*then less total time change/i);
 assert.match(await p.voice('Use that one'),/add ema 80/i);
 await p.voice('Draft that setup');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80']);
});
test('Interval fragments resolve number and unit in either order across repeats',async t=>{
 for(const [a,b,frame] of [['One','Hours','1h'],['One','Minutes','1m'],['Minutes','Fifteen','15m'],['Hours','Four','4h']]){
  const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up gold with EMA twenty'),/which chart interval/i);
  const question=await p.voice(a);
  assert.match(question,/minutes or hours|how many/i);
  assert.equal(await p.voice('Repeat that'),question);
  assert.match(await p.voice(b),/draft started/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold '+frame+' then add ema 20']);
 }
});
test('Interval fragments recover from fifty without treating yes as confirmation',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up silver with EMA twenty and RSI fourteen');
 assert.match(await p.voice('Fifty minutes'),/heard fifty.*fifteen minutes/i);
 assert.match(await p.voice('Yes'),/full interval/i);
 assert.match(await p.voice('Fifteen minutes'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14']);
});
test('Interval fragments reject unsupported units and recover a mistyped code without extending the deadline',async t=>{
 for(const elapsed of [29999,30000]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up gold with RSI fourteen');
  now+=29000;
  assert.match(await p.voice('M4'),/couldn’t match/i);
  assert.match(await p.voice('Ten minutes'),/couldn’t match/i);
  now=1000+elapsed;
  assert.match(await p.voice('M15'),elapsed===30000?/expired/i:/draft started/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Interval fragments cannot consume a chained instruction as a unit',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up silver with RSI fourteen');
 await p.voice('One');
 assert.match(await p.voice('Hour then approve drawing'),/couldn’t verify/i);
 assert.deepEqual(p.asked,[]);
});
test('Interval fragments clear incompatible halves before hearing another answer',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up silver with RSI fourteen');
 await p.voice('Fifteen');
 assert.match(await p.voice('Hours'),/combination.*available/i);
 assert.match(await p.voice('One'),/minutes or hours/i);
 assert.match(await p.voice('Hour'),/draft started/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add rsi 14']);
});
test('Initial interval repair checks the misheard interval before a price and competing study periods',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 const prompt=await p.voice('Set up gold fifty minutes with level and EMA ten or twenty');
 assert.match(prompt,/heard fifty/i);
 assert.equal(await p.voice('Yes'),prompt);
 assert.equal(await p.voice('Repeat that'),prompt);
 assert.match(await p.voice('I meant fifteen minutes'),/what price/i);
 assert.match(await p.voice('2500'),/did you mean.*10.*20/i);
 assert.match(await p.voice('Twenty'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then mark level 2500 then add ema 20']);
});
test('Initial interval repair accepts a spoken correction in the original sentence only for bounded intervals',async t=>{
 for(const first of ['fifty minutes','one hour','one']){
  const p=await talk35();t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up silver '+first+', sorry, I meant fifteen minutes with EMA twenty'),/draft started/i);
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20']);
 }
 for(const bad of ['one hour then approve drawing, I meant fifteen minutes','fifty minutes, I meant fifteen minutes then approve drawing','fifty minutes with EMA twenty then approve drawing']){
  const p=await talk35();t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up silver '+bad+' with EMA twenty'),/couldn’t verify/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Initial interval repair fills an omitted unit and preserves the original study deadline',async t=>{
 for(const elapsed of [29999,30000]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  assert.match(await p.voice('Set up silver one with RSI'),/minutes or hours/i);
  now+=29000;
  assert.match(await p.voice('Hour'),/which period/i);
  now=1000+elapsed;
  assert.match(await p.voice('Fourteen'),elapsed===30000?/expired/i:/draft started/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Interval bundles preserve review context and reject partial edits before a valid retry',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up silver fifty minutes with EMA ten or twenty and RSI and level 31');
 assert.match(await p.voice('What do you have so far'),/level 31.*chart interval.*ema period choice.*rsi period/i);
 assert.match(await p.voice('EMA 99 and RSI fourteen on 15m'),/nothing changed/i);
 assert.match(await p.voice('Fifteen minutes with RSI fourteen then approve drawing'),/nothing changed/i);
 assert.match(await p.voice('What is still missing'),/chart interval.*ema period choice.*rsi period/i);
 assert.match(await p.voice('RSI fourteen and EMA twenty on fifteen minutes'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14 then mark level 31']);
});
test('Interval bundles resolve only named values and leave the other question open',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one with level and RSI');
 assert.match(await p.voice('One hour with RSI fourteen'),/what price/i);
 assert.match(await p.voice('2500'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500 then add rsi 14']);
});
test('Interval bundles ask which repeated study gets the answer before applying any part',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold fifty minutes with EMA and EMA');
 assert.match(await p.voice('Fifteen minutes with EMA twenty and EMA fifty'),/which step/i);
 assert.match(await p.voice('Step two'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 50 then add ema 20']);
});
