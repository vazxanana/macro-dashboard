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
test('Early details preserve the interval fragment and never accept a partial action',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold fifteen with level and RSI');
 assert.match(await p.voice('Level 2500 and RSI fourteen then approve drawing'),/nothing changed/i);
 assert.match(await p.voice('RSI fourteen and level 2500'),/level 2500.*rsi 14.*minutes or hours/i);
 assert.match(await p.voice('Minutes'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then mark level 2500 then add rsi 14']);
});
test('Early details ask for positions across repeated levels and reject unrelated step numbers',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 await p.voice('Set up gold one with level and EMA twenty and level');
 const prompt=await p.voice('Level 2510 and level 2500');
 assert.match(prompt,/step 1 or step 3/i);
 assert.equal(await p.voice('Step two'),prompt);
 assert.equal(await p.voice('Repeat that'),prompt);
 assert.match(await p.voice('Step three'),/level 2500.*level 2510/i);
 await p.voice('Hour');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500 then add ema 20 then mark level 2510']);
});
test('Early details undo and redo leave the original interval question and deadline intact',async t=>{
 for(const expired of [true,false]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up gold fifteen with EMA and RSI');
  now+=29000;
  await p.voice('EMA twenty');
  assert.match(await p.voice('Undo my last answer'),/undone/i);
  assert.match(await p.voice('Redo my last answer'),/restored/i);
  if(expired)now+=1000;
  assert.match(await p.voice('Minutes'),expired?/expired/i:/which period/i);
  assert.deepEqual(p.asked,[]);
  if(!expired){
   await p.voice('Fourteen');await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 20 then add rsi 14']);
  }
 }
});
test('Unassigned number waits for the speaker to name a field before filling a mixed setup',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one with level and RSI');
 const prompt=await p.voice('Fourteen');
 assert.match(prompt,/level or r s i/i);
 assert.equal(await p.voice('Yes'),prompt);
 assert.equal(await p.voice('Repeat that'),prompt);
 assert.match(await p.voice('RSI'),/r s i 14.*minutes or hours/i);
 assert.match(await p.voice('2500.5'),/for level/i);
 await p.voice('The price');
 assert.match(await p.voice('Hour'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500.5 then add rsi 14']);
});
test('Unassigned number can be withdrawn and cannot extend the setup deadline',async t=>{
 for(const expired of [true,false]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up silver one with level and RSI');
  await p.voice('RSI fourteen');
  now+=29000;
  assert.match(await p.voice('31.25'),/for level/i);
  if(expired){
   now+=1000;
   assert.match(await p.voice('Level'),/expired/i);
  }else{
   assert.match(await p.voice('Go back'),/dropped/i);
   await p.voice('Hour');
   await p.voice('32.5');
   await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show silver 1h then mark level 32.5 then add rsi 14']);
  }
  if(expired)assert.deepEqual(p.asked,[]);
 }
});
test('Directed numbers preserve original positions and reject incompatible or filled steps',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one with level and RSI and level');
 await p.voice('2500.5');
 for(const turn of ['Step two','Step eight','Step three then approve']){
  assert.match(await p.voice(turn),/nothing changed/i);
 }
 assert.match(await p.voice('Step three'),/level 2500.5/i);
 assert.match(await p.voice('2300 for step three'),/nothing changed/i);
 assert.match(await p.voice('fifteen for step two'),/r s i 15/i);
 await p.voice('Level 2300');
 assert.match(await p.voice('Hour'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2300 then add rsi 15 then mark level 2500.5']);
});
test('Directed numbers in repeated studies survive undo and reject duplicate periods',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up silver one with EMA and EMA and level');
 await p.voice('Twenty');
 assert.match(await p.voice('Step two'),/e m a 20/i);
 assert.match(await p.voice('Twenty for step one'),/nothing changed/i);
 await p.voice('Ten for step one');
 assert.match(await p.voice('Go back'),/undone/i);
 await p.voice('Twelve');
 await p.voice('E M A');
 await p.voice('Level 31.25');
 assert.match(await p.voice('Hour'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 12 then add ema 20 then mark level 31.25']);
});
test('Numbered lists keep compound numbers together and reject an entire conflicting reply',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one with EMA and RSI');
 for(const reply of ['Twenty for step one and ten for step one','Twenty for step one and ten for step two then approve drawing','Twenty for step one and ten for step seven']){
  assert.match(await p.voice(reply),/nothing changed/i);
 }
 assert.match(await p.voice('What is still missing'),/interval.*step 1 E M A period.*step 2 R S I period/i);
 assert.match(await p.voice('One hundred and twenty for step one and ten for step two'),/E M A 120.*R S I 10/i);
 assert.match(await p.voice('Hour'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 120 then add rsi 10']);
});
test('Numbered lists work with known interval and undo together without renumbering steps',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and RSI and level');
 assert.match(await p.voice('2500 for step three and 2500 for step one'),/nothing changed/i);
 await p.voice('2500 for step three and fourteen for step two');
 assert.match(await p.voice('What is still missing'),/r s i 14.*level 2500.*step 1 price/i);
 assert.match(await p.voice('Undo my last answer'),/undone/i);
 assert.match(await p.voice('What is still missing'),/step 1 price.*step 2 R S I period.*step 3 price/i);
 assert.match(await p.voice('Redo my last answer'),/restored/i);
 assert.match(await p.voice('2300 for step one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2300 then add rsi 14 then mark level 2500']);
});
test('Period positions include filled studies and grouped answers undo in one turn',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for gold one hour then add EMA then add RSI 14 then add EMA then add ATR');
 const positions=await p.voice('Which steps need periods');
 assert.match(positions,/step 1.*first E M A.*step 3.*second E M A.*step 4.*A T R/i);
 assert.doesNotMatch(positions,/step 2/i);
 await p.voice('Fifty for step three and twenty for step one');
 assert.match(await p.voice('Undo my last answer'),/undone/i);
 assert.equal(await p.voice('Which steps need periods'),positions);
 assert.match(await p.voice('Redo my last answer'),/restored/i);
 assert.doesNotMatch(await p.voice('Which steps need periods'),/step [13]/i);
 assert.match(await p.voice('Ten for step four'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then add ema 50 then add atr 10']);
});
test('Period positions reject invalid groups and retain the setup for a clean retry',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and RSI and EMA');
 for(const tail of ['501 for step two','14.5 for step two','14 for step four','14 for step three','14 for step two then approve drawing']){
  assert.match(await p.voice('Thirty for step three and '+tail),/nothing changed/i);
 }
 assert.match(await p.voice('Thirty for step three and thirty for step one'),/repeat a step/i);
 assert.match(await p.voice('Thirty for step three and fourteen for step two'),/first E M A/i);
 assert.match(await p.voice('Twenty'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then add ema 30']);
});
test('Revising filled steps supports atomic period exchanges and keeps unrelated prices',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and level 2500 and EMA fifty and RSI');
 for(const tail of ['step two to ten','step one to fifty','step four to twenty','step three to thirty','step three to fifty then approve drawing']){
  assert.match(await p.voice('Change step one to thirty and '+tail),/nothing changed/i);
 }
 assert.match(await p.voice('Change step one to fifty and step three to twenty'),/20 to 50.*50 to 20/i);
 assert.match(await p.voice('Go back'),/undone/i);
 assert.match(await p.voice('Redo my last answer'),/restored/i);
 assert.match(await p.voice('Fourteen'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 50 then mark level 2500 then add ema 20 then add rsi 14']);
});
test('Revising filled steps releases replaced chart values but cannot restore stale copies',async t=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const p=await talk35(false,{chartState:()=>state});t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA then add RSI');
 await p.voice('Which studies are already visible?');
 await p.voice('Use visible periods');
 assert.match(await p.voice('Change step one to thirty'),/20 to 30/i);
 state.indicators=[];
 assert.match(await p.voice('Undo voice edit'),/can’t restore/i);
 assert.match(await p.voice('Fourteen'),/draft started.*ema 30.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('History preview explains grouped changes without consuming answers or redo',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and level 2500 and EMA and RSI');
 await p.voice('Twenty for step one and fifty for step three');
 const summary=await p.voice('What would undo do?');
 assert.match(summary,/reopen step 1.*20.*reopen step 3.*50/i);
 assert.equal(await p.voice('What would undo do?'),summary);
 assert.match(await p.voice('Undo my last answer'),/undone/i);
 assert.match(await p.voice('What would redo do?'),/set step 1 to E M A 20.*set step 3 to E M A 50/i);
 assert.match(await p.voice('Redo my last answer'),/restored/i);
 await p.voice('Fourteen');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2500 then add ema 50 then add rsi 14']);
});
test('History preview reports renumbering without moving a price or applying a removal',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and level 2500 and EMA and RSI');
 await p.voice('Leave out the first EMA');
 assert.match(await p.voice('What would undo do?'),/4 steps.*step 2, level 2500.*step 3, the second E M A/i);
 await p.voice('Undo my last answer');
 assert.match(await p.voice('What would redo do?'),/3 steps.*step 1, level 2500/i);
 await p.voice('Twenty for step one and fifty for step three and fourteen for step four');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2500 then add ema 50 then add rsi 14']);
});
test('History preview rechecks copied studies and never authorizes a stale restoration',async t=>{
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const p=await talk35(false,{chartState:()=>state});t.after(()=>p.live.dispose());
 await p.voice('Start voice setup for current chart then add EMA then add RSI');
 await p.voice('Which studies are already visible?');
 await p.voice('Use visible periods');
 await p.voice('Change step one to thirty');
 assert.match(await p.voice('What would undo do?'),/from ema 30 to ema 20/i);
 state.indicators=[];
 assert.match(await p.voice('What would undo do?'),/can’t restore/i);
 assert.match(await p.voice('Undo voice edit'),/can’t restore/i);
 assert.match(await p.voice('Fourteen'),/draft started.*ema 30.*rsi 14/i);
 assert.deepEqual(p.asked,[]);
});
test('Period questions clarify an ambiguous reference then compare without assigning a period',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and RSI');
 const question=await p.voice('What does that do?');
 assert.match(question,/which indicator/i);
 assert.equal(await p.voice('Twenty'),question);
 assert.match(await p.voice('E M A'),/recent prices/i);
 assert.match(await p.voice('Compare that with RSI'),/recent prices.*gains and losses/i);
 assert.match(await p.voice('Back to my setup'),/each remaining study/i);
 await p.voice('Twenty for step one and fourteen for step two');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('Period questions preserve a linked rounding decision and the original deadline',async t=>{
 for(const expired of [true,false]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with EMA and RSI');
  await p.voice('EMA half RSI');
  await p.voice('Fifteen');
  now+=29000;
  assert.match(await p.voice('Why do you need that?'),/linked periods.*14 or 16/i);
  assert.match(await p.voice('What does RSI stand for?'),/gains and losses.*14 or 16/i);
  if(expired)now+=1000;
  assert.match(await p.voice('The second one'),expired?/expired/i:/draft started/i);
  assert.deepEqual(p.asked,[]);
  if(!expired){
   await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 8 then add rsi 16']);
  }
 }
});
test('Linked spans compare the full calculation without choosing either source',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold fifteen minutes with EMA and RSI');
 await p.voice('EMA half RSI');
 await p.voice('Fifteen');
 assert.match(await p.voice('How much time does each cover?'),/14 covers 3 hours and 30 minutes.*7 covers 1 hour and 45 minutes.*16 covers 4 hours.*8 covers 2 hours/i);
 assert.match(await p.voice('Yes'),/14 or 16/i);
 assert.match(await p.voice('The second one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 8 then add rsi 16']);
});
test('Linked spans invert chained ratios and bracket infeasible targets without silent rounding',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up silver fifteen minutes with EMA and RSI and ATR');
 await p.voice('EMA half RSI and RSI twice ATR');
 assert.match(await p.voice('Make EMA cover two hours then approve drawing'),/nothing changed/i);
 assert.match(await p.voice('What source gives EMA two hours?'),/^exact fit.*8 covers 2 hours.*16 covers 4 hours.*source period, 8/i);
 assert.match(await p.voice('Make EMA cover 100 minutes'),/no exact fit.*6 or 7/i);
 assert.match(await p.voice('The first one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 6 then add rsi 12 then add atr 6']);
});
test('Period explanations never silently bind an ambiguous number to the first study',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and RSI');
 await p.voice('What does RSI do?');
 for(const value of ['Fourteen','Digits one four'])assert.match(await p.voice(value),/which study/i);
 await p.voice('RSI fourteen');
 await p.voice('Twenty');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('Linked time limits intersect several studies, reject conflicts and restore a previous choice',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold fifteen minutes with EMA and RSI and ATR');
 await p.voice('EMA twice RSI and ATR half RSI');
 assert.match(await p.voice('Keep EMA at least seven hours and ATR at most two hours'),/14 or 16/i);
 assert.match(await p.voice('Keep RSI at most three hours'),/no source period/i);
 assert.match(await p.voice('Twelve'),/outside.*14/i);
 assert.match(await p.voice('Keep EMA at most seven hours'),/only 14 fits/i);
 assert.match(await p.voice('Yes'),/source period.*14/i);
 assert.match(await p.voice('Undo that constraint'),/14 or 16/i);
 assert.match(await p.voice('The second one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 32 then add rsi 16 then add atr 8']);
});
test('Linked time limits cannot be bypassed by a trial, a new target or appended actions',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up silver fifteen minutes with EMA and RSI');
 await p.voice('EMA half RSI');
 await p.voice('Keep EMA at least two hours and RSI at most five hours');
 assert.match(await p.voice('What if I use fourteen'),/outside.*16/i);
 assert.match(await p.voice('Keep RSI at most four hours and apply it'),/nothing changed/i);
 assert.match(await p.voice('Make EMA cover three hours'),/no exact fit.*source period, 20/i);
 assert.match(await p.voice('Use that'),/say the source period, 20/i);
 assert.match(await p.voice('Twenty'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 10 then add rsi 20']);
});
test('Conflicting chart limits offer minimum changes and invalidate older ordinal selections',async t=>{
 for(const lower of [true,false]){
  const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
  await p.voice('Set up gold fifteen minutes with EMA and RSI and ATR');
  await p.voice('EMA twice RSI and ATR half RSI');
  await p.voice('Keep EMA at least seven hours and ATR at most two hours');
  const detail=await p.voice('Keep EMA at least eight hours and ATR at most 105 minutes');
  assert.match(detail,/minimum from 8 hours to 7 hours.*maximum from 1 hour and 45 minutes to 2 hours/i);
  assert.equal(await p.voice('The first one'),detail);
  assert.equal(await p.voice('Relax EMA maximum'),detail);
  assert.equal(await p.voice('Relax EMA minimum then approve drawing'),detail);
  const n=lower?14:16;
  assert.match(await p.voice(lower?'Relax EMA minimum':'Relax ATR maximum'),new RegExp('only '+n+' fits','i'));
  assert.match(await p.voice(lower?'Sixteen':'Fourteen'),/outside/i);
  assert.match(await p.voice(String(n)),/draft started/i);
  assert.deepEqual(p.asked,[]);
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema '+(2*n)+' then add rsi '+n+' then add atr '+(n/2)]);
 }
});
test('Explaining the linked calculation preserves both choices for a spoken selection',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold fifteen minutes with EMA and RSI');
 await p.voice('EMA half RSI');
 await p.voice('What source gives RSI 225 minutes?');
 assert.match(await p.voice('Why do you need that number?'),/half.*14 or 16/i);
 assert.match(await p.voice('The second one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 8 then add rsi 16']);
});
test('Linked goal fitting balances saved chart time, explains tradeoffs and changes priorities',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and RSI fourteen');
 await p.voice('Save voice study goal');await p.voice('Discard voice setup');
 await p.voice('Set up silver fifteen minutes with EMA and RSI');
 await p.voice('EMA twice RSI');
 assert.match(await p.voice('Which fits my saved goal?'),/2 hours and 45 minutes.*say 45/i);
 assert.match(await p.voice('Why?'),/2 hours and 30 minutes longer.*2 hours and 45 minutes shorter/i);
 assert.match(await p.voice('What if I prioritize EMA?'),/prioritized.*say 40/i);
 assert.match(await p.voice('Why?'),/E M A matches.*4 hours shorter/i);
 assert.match(await p.voice('Yes'),/say 40/i);
 await p.voice('Forty');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add rsi 40']);
});
test('Linked goal fitting keeps tied choices open and honors a later time limit',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and RSI fifteen');
 await p.voice('Save voice study goal');await p.voice('Discard voice setup');
 await p.voice('Set up silver one hour with EMA and RSI');
 await p.voice('EMA same as RSI');
 assert.match(await p.voice('Which fits my saved goal?'),/17 or 18/i);
 assert.match(await p.voice('Why?'),/at 17.*at 18/i);
 await p.voice('Keep RSI at most sixteen hours');
 assert.match(await p.voice('Which fits my saved goal?'),/say 16/i);
 assert.match(await p.voice('What if I prioritize EMA?'),/say 16/i);
 await p.voice('Sixteen');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 16 then add rsi 16']);
});
test('Linked goal fitting declines repeated saved periods without losing the calculation',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and EMA fifty and RSI fourteen');
 await p.voice('Save voice study goal');await p.voice('Discard voice setup');
 await p.voice('Set up silver one hour with EMA and RSI');
 await p.voice('EMA twice RSI');
 assert.match(await p.voice('Which fits my saved goal?'),/unambiguous/i);
 assert.match(await p.voice('Fourteen'),/draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('Saved reference choices resolve two repeated families without treating target periods as source answers',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMAs twenty and fifty and RSI ten and RSI fourteen');
 await p.voice('Save voice study goal');await p.voice('Discard voice setup');
 await p.voice('Set up silver fifteen minutes with EMA and RSI');
 await p.voice('EMA twice RSI');
 const first=await p.voice('Which fits my saved goal?');
 assert.match(first,/20 or 50/i);
 for(const reply of ['Twenty','The second one','Use saved EMA thirty','Use saved EMA twenty then approve drawing']){
  assert.equal(await p.voice(reply),first);
 }
 const second=await p.voice('Use saved EMA twenty');
 assert.match(second,/10 or 14/i);
 assert.equal(await p.voice('Use saved EMA fifty'),second);
 assert.equal(await p.voice('Ten'),second);
 assert.match(await p.voice('Use saved RSI ten'),/all linked.*say 40/i);
 assert.match(await p.voice('What if I prioritize RSI?'),/say 40/i);
 assert.match(await p.voice('Forty'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 80 then add rsi 40']);
});
test('A split spoken number preserves the saved goal recommendation for follow-up questions',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA twenty and RSI fourteen');
 await p.voice('Save voice study goal');await p.voice('Discard voice setup');
 await p.voice('Set up silver one hour with EMA and RSI');
 await p.voice('EMA twice RSI');
 const answer=await p.voice('What if I prioritize RSI?');
 assert.match(answer,/say 14/i);
 assert.equal(await p.voice('One four'),answer);
 assert.match(await p.voice('Why that one?'),/R S I matches/i);
 assert.match(await p.voice('Digits one four'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 28 then add rsi 14']);
});
test('Brief clipped speech cannot substitute another number for a single linked offer',async t=>{
 const p=await talk35(false,{frameSize:320,setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and RSI');
 await p.voice('EMA half RSI');
 assert.match(await p.voice('What source gives RSI 840 minutes?'),/source period, 14/i);
 for(const word of ['Four','Fourteen']){
  p.scheduled.get(260)?.();p.spoken.length=0;
  const count=p.requests.length;
  for(let i=0;i<30;i++)p.feed(.001,33);
  for(const x of [540,810,1090,970,720,810,690,520])p.feed(x/32768,x);
  for(let i=0;i<30;i++)p.feed(.001,33);
  assert.equal(p.requests.length,count+1);
  p.requests.at(-1).finish(word);await p.flush();
  assert.match(p.spoken.join(' '),word==='Four'?/missed.*source period, 14/i:/draft started/i);
 }
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 7 then add rsi 14']);
});
test('Consecutive noise markers recover only a pending question, never an incomplete command',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with EMA and RSI');
 await p.voice('EMA half RSI');await p.voice('Fifteen');
 assert.match(await p.voice('[unclear] [noise]'),/missed.*14 or 16/i);
 assert.match(await p.voice('(inaudible), <unk>!'),/missed.*14 or 16/i);
 assert.match(await p.voice('The second one'),/draft started/i);
 await p.voice('Discard voice setup');
 await p.voice('Set up gold one hour with EMA and RSI');
 assert.match(await p.voice('Twenty [noise] [unclear] then approve drawing'),/whole request/i);
 assert.deepEqual(p.asked,[]);
});
test('Saved study initials may cross transcript boundaries without extending the deadline',async t=>{
 for(const expired of [true,false]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with EMA twenty and EMA fifty and RSI fourteen');
  await p.voice('Save voice study goal');await p.voice('Discard voice setup');
  await p.voice('Set up silver one hour with EMA and RSI');await p.voice('EMA twice RSI');
  await p.voice('Which fits my saved goal?');
  now+=29000;
  assert.equal(await p.voice('Use saved E M'),'');
  if(expired)now+=1000;
  assert.match(await p.voice('A twenty'),expired?/expired/i:/say 11/i);
  assert.deepEqual(p.asked,[]);
  if(!expired){
   await p.voice('Eleven');await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 22 then add rsi 11']);
  }
 }
});
test('Exact price readbacks suppress identical quotes but preserve one-digit corrections',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 p.live.reply('Mark level 1.085020 on EURUSD.');
 await p.voice('Mark level 1.08502 on euro dollar');
 assert.deepEqual(p.asked,[]);
 await p.voice('Mark level 1.08503 on euro dollar');
 assert.deepEqual(p.asked,['Mark level 1.08503 on euro dollar']);
 assert.equal(echo('Mark level 27,150.20 on NAS100','Mark level 27150.2 on Nasdaq 100.'),true);
 assert.equal(echo('Mark level 1.08502 on pound dollar','Mark level 1.08502 on euro dollar.'),false);
 assert.equal(echo('Mark level 1.08502 then approve drawing','Mark level 1.08502 then approve drawing.'),true);
});
test('Talk and the avatar connect price range endpoints without changing negative signs',async t=>{
 const w={};setup(w);
 const quote='EUR/USD support 1.08250–1.08500.';
 assert.match(w.brief(quote),/1.08250 to 1.08500/);
 assert.match(w.brief('Demand zone 27,100–27,200. Change -2%.'),/27,100 to 27,200.*-2 percent/);
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 p.live.reply(quote);
 assert.match(p.spoken.join(' '),/1.0825 to 1.085/);
});
test('Mixed spoken price digits keep fractional zeros and recover from homophones',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up EURUSD one hour with level and RSI fourteen');
 for(const word of ['too','won','ate']){
  assert.match(await p.voice('One point oh eight five oh '+word),/repeat the whole price/i);
 }
 assert.match(await p.voice('One point 0 eight 5 oh 2'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show eurusd 1h then mark level 1.08502 then add rsi 14']);
});
test('Explicit mixed whole price digits work without joining an unlabeled series',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and RSI fourteen');
 assert.match(await p.voice('Digits 2 five oh 0 point zero 5'),/draft started/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500.05 then add rsi 14']);
 assert.equal(echo('Mark level 2 5 0 0','Mark level 2500.'),false);
});
test('Spoken decimal echo checks exact digits across formats and inside draft readbacks',async t=>{
 const heard='Mark level one point zero eight five oh two on euro dollar';
 assert.equal(echo(heard,'Mark level 1.085020 on EURUSD.'),true);
 assert.equal(echo(heard,'Mark level one point zero eight five oh one on euro dollar.'),false);
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level 2500.51');
 assert.equal(await p.voice('Mark level two thousand five hundred point five one'),'');
 assert.match(await p.voice('Mark level 2500.55'),/queued addition 2/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500.51 then mark level 2500.55']);
});
test('A decimal pause waits for the full fractional answer and keeps the price precise',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up EURUSD one hour with level and RSI fourteen');
 assert.equal(await p.voice('One point'),'');
 assert.match(await p.voice('zero eight five zero two'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show eurusd 1h then mark level 1.08502 then add rsi 14']);
});
test('A decimal pause cannot commit the whole number at timeout or renew the deadline',async t=>{
 for(const expired of [false,true]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with level and RSI fourteen');
  now+=expired?29500:5000;
  assert.equal(await p.voice('2500 point'),'');
  now+=expired?500:1300;
  p.scheduled.get(expired?500:1300)();await p.flush();
  assert.match(p.spoken.join(' '),expired?/expired/i:/what price/i);
  assert.deepEqual(p.asked,[]);
  if(!expired){
   assert.match(await p.voice('2500.25'),/draft started/i);
   await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2500.25 then add rsi 14']);
  }
 }
});
test('Spoken price self-corrections replace only the current answer, even across a pause',async t=>{
 for(const marker of ['sorry','sorry, I meant','actually']){
  const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with level 2480 and level and RSI fourteen');
  assert.equal(await p.voice('2500.51, '+marker),'');
  assert.match(await p.voice('2500.55 then approve drawing'),/repeat the corrected price/i);
  assert.equal(await p.voice('2500.51, '+marker),'');
  assert.match(await p.voice('2500.55'),/draft started/i);
  assert.deepEqual(p.asked,[]);
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2480 then mark level 2500.55 then add rsi 14']);
 }
});
test('Price alternatives use exact distances and cannot leak a choice into the next level',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up EURUSD one hour with level and level and RSI fourteen');
 const prompt=await p.voice('1.08505 or 1.08501');
 assert.match(prompt,/step 1.*1.08505 or 1.08501/i);
 assert.match(await p.voice('How far apart are they?'),/0\.00004\./i);
 assert.match(await p.voice('Which is closer to 1.08503?'),/equally close.*0\.00002 and 0\.00002/i);
 assert.match(await p.voice('Which is closer to 1.08502?'),/1\.08501 is closer.*0\.00003 and 0\.00001/i);
 assert.equal(await p.voice('Yes'),prompt);
 assert.match(await p.voice('The lower one'),/step 2/i);
 assert.match(await p.voice('The first one'),/step 2/i);
 await p.voice('1.09');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show eurusd 1h then mark level 1.08501 then mark level 1.09 then add rsi 14']);
});
test('Price alternatives discard invalid replacements, allow withdrawal and respect expiry',async t=>{
 for(const expired of [true,false]){
  let now=1000;
  const p=await talk35(false,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with level 2400 and level and RSI fourteen');
  for(const invalid of ['2400 or 2500','2500.0 or 2500','2500 or 2510 then approve drawing']){
   await p.voice('2500 or 2510');
   assert.match(await p.voice(invalid),/distinct/i);
   assert.match(await p.voice('The second one'),/what price/i);
  }
  await p.voice('2500 or 2510');
  assert.match(await p.voice('Neither'),/what price/i);
  now+=29000;
  await p.voice('2500.51 or 2500.55');
  if(expired)now+=1000;
  assert.match(await p.voice('The higher one'),expired?/expired/i:/draft started/i);
  assert.deepEqual(p.asked,[]);
  if(!expired){
   await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2400 then mark level 2500.55 then add rsi 14']);
  }
 }
});
test('Relative price selection uses only the latest unique result and clears a stale reference',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level 2400 and level and RSI fourteen');
 await p.voice('2500 or 2510');
 assert.match(await p.voice('Which is closer to step one?'),/step 1 at 2400.*2500 is closer/i);
 await p.voice('Change level 2400 to 2520');
 assert.match(await p.voice('Use the closer one'),/reference price/i);
 assert.match(await p.voice('Which is closer to step one?'),/step 1 at 2520.*2510 is closer/i);
 assert.match(await p.voice('Use the closer one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2520 then mark level 2510 then add rsi 14']);
});
test('Relative price selection rejects ties and cannot reuse a comparison for another pair',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up EURUSD one hour with level and RSI fourteen');
 await p.voice('1.08501 or 1.08505');
 await p.voice('Which is closer to 1.08502?');
 await p.voice('Which is closer to 1.08503?');
 assert.match(await p.voice('Use the closer one'),/equally close/i);
 await p.voice('1.08509 or 1.08501');
 assert.match(await p.voice('Use the closer one'),/reference price/i);
 await p.voice('Which is closer to 1.08502?');
 assert.match(await p.voice('Use the farther one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show eurusd 1h then mark level 1.08509 then add rsi 14']);
});
test('A price pair stays binding through grouped values, direct step assignments and repairs',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold 1h with level and RSI fourteen or twenty');
 await p.voice('2500 or 2510');
 for(const turn of ['Level 2600 and RSI fourteen','2600 for step one','2500, sorry, 2600']){
  assert.match(await p.voice(turn),/which price.*2500 or 2510/i);
 }
 assert.match(await p.voice('Level 2510 and RSI fourteen'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2510 then add rsi 14']);
});
async function closePanel(t){
 const state={page:'X Charts',market:'xag',frame:'15m',activeChart:2,layout:2};
 const cell={k:'xag',tf:'15m',bars:100,shown:100,replay:false,hidden:false,last:31.52};
 const view={n:2,act:1,cells:[{...cell,last:31.74},cell]};
 const p=await talk35(false,{chartState:()=>state,speechChart:()=>state,setup:w=>{
  setup(w);w.AureumPageCompanion={study:()=>({key:'chart'})};w.cpState=()=>view;
 }});
 t.after(()=>p.live.dispose());
 await p.voice('Set up this chart with level and RSI fourteen');
 assert.match(await p.voice('31.50 or 31.75'),/which price/i);
 return {p,state,view,cell};
}
test('Loaded close comparisons use the active chart and recheck a moving candle before selection',async t=>{
 const {p,cell}=await closePanel(t);
 assert.match(await p.voice('Which is closer to the chart price?'),/loaded close, 31.52.*31.5 is closer/i);
 cell.last=31.74;
 assert.match(await p.voice('Use the closer one'),/changed or is unavailable/i);
 assert.match(await p.voice('Which is closer to the last close?'),/31.75 is closer/i);
 assert.match(await p.voice('Use the closer one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then mark level 31.75 then add rsi 14']);
});
test('Loaded close comparisons reject replay, hidden or mismatched cells and stale panels',async t=>{
 const {p,view,cell,state}=await closePanel(t);
 for(const changes of [{hidden:true},{replay:true},{k:'xau'},{tf:'1h'},{shown:0},{bars:0},{last:NaN},{last:-1}]){
  view.cells[1]={...cell,...changes};
  assert.match(await p.voice('Which is closer to the chart price?'),/unavailable/i);
 }
 view.cells[1]=cell;
 assert.match(await p.voice('Which is closer to the chart price?'),/31.5 is closer/i);
 state.activeChart=1;
 assert.match(await p.voice('Use the closer one'),/changed or expired/i);
 assert.deepEqual(p.asked,[]);
});
test('Loaded close comparisons distinguish a bracket, equality and two prices on one side',async t=>{
 const {p,cell}=await closePanel(t);
 cell.last=31.25;
 assert.match(await p.voice('Do they bracket the chart price?'),/no.*above.*above/i);
 assert.match(await p.voice('Use the one above'),/exactly one/i);
 cell.last=31.5;
 assert.match(await p.voice('Do they bracket the chart price?'),/no.*at the close.*above/i);
 assert.match(await p.voice('Use the one below'),/exactly one/i);
 cell.last=31.6;
 assert.match(await p.voice('Do they bracket the chart price?'),/yes.*below.*above/i);
 assert.match(await p.voice('Use the one above'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then mark level 31.75 then add rsi 14']);
});
test('Chart offsets calculate exact prices around the active close and fill nonadjacent slots in either order',async t=>{
 for(const higher of [true,false]){
  const {p,cell}=await closePanel(t);
  await p.voice('Discard voice setup');
  await p.voice('Set up this chart with level and EMA twenty and level');
  assert.match(await p.voice('0.25 above and below the chart price'),/31.52.*31.27 or 31.77/i);
  assert.match(await p.voice('Use both'),/order/i);
  cell.last=31.6;
  assert.match(await p.voice('Use both lower first'),/recalculate/i);
  assert.match(await p.voice('0.25 above and below the chart price'),/31.35 or 31.85/i);
  assert.match(await p.voice(higher?'Use both higher first':'Use both lower first'),/draft started/i);
  assert.deepEqual(p.asked,[]);
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show silver 15m then mark level '+(higher?'31.85':'31.35')+' then add ema 20 then mark level '+(higher?'31.35':'31.85')]);
 }
});
test('Chart offsets reject nonpositive endpoints and invalidate even an exact reply after a price move',async t=>{
 const {p,cell}=await closePanel(t);
 assert.match(await p.voice('40 either side of the last close'),/invalid/i);
 await p.voice('0.1 either side of the last close');
 cell.last=31.53;
 assert.match(await p.voice('31.62'),/recalculate/i);
 assert.match(await p.voice('The first one'),/what price/i);
 assert.deepEqual(p.asked,[]);
});
test('Both price assignments undo together and can be reordered without losing a study question',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and level and RSI fourteen or twenty');
 await p.voice('2510 or 2500');
 await p.voice('Use both lower first');
 assert.match(await p.voice('Go back'),/2510 or 2500/i);
 await p.voice('Use both in order');
 await p.voice('Fourteen');
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2510 then mark level 2500 then add rsi 14']);
});
test('A percentage offset is recalculated from the latest close without rounding or choosing for the speaker',async t=>{
 const {p,cell}=await closePanel(t);
 cell.last=1.08457;
 assert.match(await p.voice('Zero point one five percent either side of the chart price'),/eight decimal places/i);
 assert.match(await p.voice('Zero point one percent either side of the chart price'),/1\.08348543 or 1\.08565457/);
 cell.last=1.1;
 assert.match(await p.voice('Recalculate'),/1\.0989 or 1\.1011/);
 assert.match(await p.voice('The higher one'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then mark level 1.1011 then add rsi 14']);
});
test('An offset survives a stale choice but a manually supplied pair clears it',async t=>{
 const {p,cell}=await closePanel(t);
 await p.voice('0.25 above and below the chart price');
 cell.last=31.6;
 assert.match(await p.voice('The first one'),/recalculate/i);
 assert.match(await p.voice('Recalculate'),/31.35 or 31.85/i);
 await p.voice('31.5 or 31.75');
 assert.match(await p.voice('Recalculate'),/offset first.*31.5 or 31.75/i);
 assert.deepEqual(p.asked,[]);
});
test('Undo never speaks outdated chart prices and can regenerate the original spacing',async t=>{
 const {p,cell}=await closePanel(t);
 await p.voice('Discard voice setup');
 await p.voice('Set up this chart with level and level and RSI fourteen');
 await p.voice('0.1 above and below the chart price');
 assert.match(await p.voice('The higher one'),/step 2/i);
 cell.last=32;
 const undo=await p.voice('Go back');
 assert.match(undo,/recalculate/i);
 assert.doesNotMatch(undo,/31\.42|31\.62/);
 assert.match(await p.voice('Recalculate'),/31.9 or 32.1/i);
 assert.match(await p.voice('Use both lower first'),/draft started/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then mark level 31.9 then mark level 32.1 then add rsi 14']);
});

test('Evenly spaced levels reverse across studies and stay in draft until preview',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with a level and EMA twenty and a level and RSI fourteen and a level');
 await p.voice('2500 or 2520');
 assert.match(await p.voice('Space the levels evenly'),/spacing 10.*step 1 at 2500.*step 3 at 2510.*step 5 at 2520/i);
 assert.match(await p.voice('Reverse it'),/step 1 at 2520.*step 5 at 2500/i);
 assert.match(await p.voice('Accept this spacing'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2520 then add ema 20 then mark level 2510 then add rsi 14 then mark level 2500']);
});
test('Evenly spaced decimal levels refuse rounding and allow a new range',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up EURUSD one hour with level and EMA twenty and level and level and level');
 await p.voice('1.08457 or 1.08458');
 assert.match(await p.voice('Space the levels evenly'),/eight decimals/i);
 await p.voice('1.08457 or 1.08460');
 assert.match(await p.voice('Space the levels evenly'),/1.08457.*1.08458.*1.08459.*1.0846/);
 assert.deepEqual(p.asked,[]);
});
test('Evenly spaced levels refuse collisions with fixed prices',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and level 2510 and level and level');
 await p.voice('2500 or 2520');
 assert.match(await p.voice('Space the levels evenly'),/conflicts/i);
 assert.deepEqual(p.asked,[]);
});
test('Evenly spaced levels require review after a close changes',async t=>{
 const {p,cell}=await closePanel(t);await p.voice('Discard voice setup');
 await p.voice('Set up this chart with level and level and level');
 await p.voice('0.25 above and below the chart price');
 assert.match(await p.voice('Space the levels evenly'),/spacing/i);
 cell.last=31.6;
 assert.match(await p.voice('Use those levels'),/recalculate/i);
 await p.voice('Recalculate');
 assert.match(await p.voice('Use those levels'),/space the levels evenly first/i);
 assert.deepEqual(p.asked,[]);
});

async function spacedGold(t){
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up gold one hour with level and EMA twenty and level and level');
 await p.voice('2500 or 2520');
 await p.voice('Space the levels evenly higher first');
 return p;
}
test('Range edits translate descending prices and keep the study in place',async t=>{
 const p=await spacedGold(t);
 assert.match(await p.voice('Move them all up by 2.5'),/2522.5.*2512.5.*2502.5/);
 assert.match(await p.voice('Move them all down by 2503'),/below zero/i);
 assert.match(await p.voice('Accept this spacing'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2522.5 then add ema 20 then mark level 2512.5 then mark level 2502.5']);
});
test('Range edits preserve the midpoint and refuse fractional precision loss',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 await p.voice('Set up EURUSD one hour with level and level and level and level');
 await p.voice('1.00000001 or 1.00000004');
 assert.match(await p.voice('Space the levels evenly'),/spacing/i);
 assert.match(await p.voice('Set spacing to 0.00000002'),/eight decimals/i);
 assert.match(await p.voice('Set spacing to 0.00000003'),/0.99999998.*1.00000001.*1.00000004.*1.00000007/);
 assert.deepEqual(p.asked,[]);
});
test('Range edits center the proposed prices without altering the gap',async t=>{
 const p=await spacedGold(t);
 assert.match(await p.voice('Center them on 2600'),/2610.*2600.*2590/);
 assert.match(await p.voice('Use those levels'),/draft started/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2610 then add ema 20 then mark level 2600 then mark level 2590']);
});
test('Range edits undo individual changes in order including direction',async t=>{
 const p=await spacedGold(t);
 await p.voice('Set spacing to five');await p.voice('Reverse it');await p.voice('Center them on 2600');
 assert.match(await p.voice('Undo spacing change'),/2505.*2510.*2515/);
 assert.match(await p.voice('Undo spacing change'),/2515.*2510.*2505/);
 assert.match(await p.voice('Undo spacing change'),/2520.*2510.*2500/);
 assert.match(await p.voice('Undo spacing change'),/no earlier/i);
 assert.deepEqual(p.asked,[]);
});
test('Range edits cannot restore a proposal from an outdated close',async t=>{
 const {p,cell}=await closePanel(t);await p.voice('Discard voice setup');
 await p.voice('Set up this chart with level and level and level');
 await p.voice('0.25 above and below the chart price');
 await p.voice('Space the levels evenly');
 assert.match(await p.voice('Set spacing to 0.5'),/31.02.*31.52.*32.02/);
 cell.last=31.6;
 assert.match(await p.voice('Undo spacing change'),/recalculate/i);
 await p.voice('Recalculate');
 assert.match(await p.voice('Accept this spacing'),/space the levels evenly first/i);
 assert.deepEqual(p.asked,[]);
});
