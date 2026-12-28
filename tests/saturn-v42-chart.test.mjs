import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(){
 const state=[{do:'existing'}];
 const env={time:10000,now:()=>env.time,onDesk:()=>true,load:()=>({}),alerts:()=>[],
  snap:()=>JSON.stringify(state),undesk:s=>state.splice(0,state.length,...JSON.parse(s)),
  desk:s=>{state.push(s);return 'OK'},chart:(market,frame)=>env.desk({do:'chart',market,frame})};
 return {state,env,run:q=>T.run(T.plan(q),env)};
}
test('Reviewed Whisper text requires a preview before chart changes and supports undo',async()=>{
 const f=chart();
 assert.match((await f.run('Set up Gold 1 hour with EMA 20 and RSI 14.')).text,/Preview only.*Gold 1h.*EMA 20.*RSI 14/s);
 assert.deepEqual(f.state,[{do:'existing'}]);
 assert.ok((await f.run('apply chart setup')).ok);
 assert.deepEqual(f.state.slice(1),[{do:'chart',market:'xau',frame:'1h'},{do:'ind',list:[{t:'ema',n:20}]},{do:'ind',list:[{t:'rsi',n:14}]}]);
 await f.run('undo');assert.deepEqual(f.state,[{do:'existing'}]);
});
test('Spoken studies, levels and previous extremes retain their order',async()=>{
 const f=chart();
 const result=await f.run('Please set up silver fifteen minutes with a 20-period exponential moving average, level at 31.25 and previous day high and low.');
 assert.match(result.text,/preview only.*silver 15m.*EMA 20.*31.25.*day/is);
 assert.equal(f.state.length,1);
});
test('Ambiguous average and omitted period resolve one at a time without overwriting the known number',async()=>{
 const f=chart();
 assert.match((await f.run('Set up Gold 1 hour with the MA20 and RSI.')).text,/which moving average/i);
 assert.match((await f.run('Use EMA 50 for this setup')).text,/period 20/i);
 assert.match((await f.run('Use EMA for this setup')).text,/which period for RSI/i);
 assert.match((await f.run('Use fourteen for this setup')).text,/preview only.*EMA 20.*RSI 14/is);
 assert.equal(f.state.length,1);
});
test('Setup questions expire across other tasks, account boundaries, clock changes and chat resets',async()=>{
 for(const reason of ['other','clock','expiry','reset','account']){
  const f=chart();await f.run('Set up gold 1h with MA20 and RSI 14');
  if(reason==='clock')f.env.time--;
  if(reason==='expiry')f.env.time+=30000;
  if(reason==='other')await f.run('cancel chart setup');
  if(reason==='reset')T.clearSetupQuestion(f.env);
  const target=reason==='account'?chart():f;
  assert.match((await target.run('use EMA for this setup')).text,/no current question/i);
  assert.equal(target.state.length,1);
 }
});
test('Invalid setup sentences reject the entire instruction including chained approval',async()=>{
 for(const part of ['EMA 20 and EMA 20','EMA 501','level 0','RSI 14 then apply chart setup','EMA 20 then buy gold','EMA 20 and sell','EMA 20 or RSI 14','level 1.123456789','EMA 20 and level 12.0 and level 12']){
  const f=chart(),q='Set up gold one hour with '+part;
  assert.deepEqual(T.plan(q),[{do:'previewIssue'}],q);
  await f.run(q);await f.run('apply chart setup');assert.equal(f.state.length,1);
 }
});

function chatChart(){
 const f=chart();
 f.say=text=>{
  const steps=T.planContext(text,f.env)||T.plan(text);
  return steps?T.run(steps,f.env):null;
 };
 return f;
}
test('Brief chat replies complete the reviewed transcript without needing command phrasing',async()=>{
 const f=chatChart();
 assert.match((await f.say('Set up Gold 1 hour with the MA20 and RSI.')).text,/which moving average/i);
 assert.match((await f.say('E M A')).text,/which period for RSI/i);
 assert.match((await f.say('fourteen')).text,/preview only.*EMA 20.*RSI 14/is);
 assert.equal(f.state.length,1);
 assert.equal(T.setupTurn('EMA',f.env),null);
});
test('A recap distinguishes confirmed studies, unresolved slots and fixed levels without extending the original deadline',async()=>{
 const f=chatChart();
 await f.say('Set up silver one hour with MA20 and level 31.25 and RSI');
 f.env.time+=29000;
 assert.match((await f.say('What do you have so far?')).text,/Silver 1h.*type missing 20.*31.25.*RSI period missing/i);
 f.env.time+=1000;
 assert.match((await f.say('EMA')).text,/no current question/i);
 assert.equal(f.state.length,1);
});
test('A missing average accepts a name and number in either order across turns',async()=>{
 for(const [first,second] of [['twenty','exponential'],['EMA','20']]){
  const f=chatChart();
  await f.say('Set up gold 1h with moving average and RSI 14');
  assert.match((await f.say(first)).text,/which/i);
  assert.match((await f.say(second)).text,/preview only.*EMA 20.*RSI 14/is);
  assert.equal(f.state.length,1);
 }
});
test('A named later study can be answered first without filling the current slot',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with MA20 and RSI and ATR');
 assert.match((await f.say('ATR 10')).text,/which moving average/i);
 await f.say('RSI fourteen');
 assert.match((await f.say('EMA')).text,/preview only.*EMA 20.*RSI 14.*ATR 10/is);
 assert.equal(f.state.length,1);
});
test('A topic change releases terse replies and unrelated setups are not chart commands',async()=>{
 const f=chatChart();
 assert.equal(T.plan('set up reminders with my schedule'),null);
 await f.say('Set up gold 1h with MA20');
 assert.equal(T.setupTurn('What did we talk about yesterday?',f.env),null);
 assert.equal(T.setupTurn('EMA',f.env),null);
 await f.say('Set up gold 1h with MA20');
 assert.match((await f.say('never mind')).text,/discarded/i);
 assert.equal(T.setupTurn('EMA',f.env),null);
 assert.equal(f.state.length,1);
});

test('One correction changes the chart and a confirmed period, preserving an unanswered study and later steps',async()=>{
 const f=chatChart();
 await f.say('Set up gold one hour with EMA twenty, RSI and ATR ten.');
 const response=await f.say('Actually, make that silver on fifteen minutes and change EMA twenty to fifty.');
 assert.match(response.text,/Silver 15m, EMA 50, RSI period missing, ATR 10/);
 assert.match((await f.say('fourteen')).text,/preview only.*Silver 15m.*EMA 50.*RSI 14.*ATR 10/is);
 assert.equal(f.state.length,1);await f.say('apply chart setup');
 assert.equal(f.state[1].market,'xag');assert.equal(f.state[1].frame,'15m');
 assert.deepEqual(f.state.slice(2).map(s=>s.list[0].n),[50,14,10]);
 await f.say('undo');assert.deepEqual(f.state,[{do:'existing'}]);
});
test('Exact span conversion updates confirmed and partially known periods and refuses rounding',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with EMA 21 and MA20 and RSI');
 assert.match((await f.say('change the timeframe to 4h keeping duration')).text,/cannot keep/i);
 assert.match((await f.say('change the interval to fifteen minutes keeping duration')).text,/15m.*EMA 84.*type missing 80/);
 await f.say('SMA');
 assert.match((await f.say('14')).text,/EMA 84.*SMA 80.*RSI 14/s);
 assert.equal(f.state.length,1);
});
test('Correction matching uses the original steps, permits a swap and rejects duplicate destinations',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with EMA 20 and EMA 50 and RSI');
 assert.match((await f.say('change EMA to 15')).text,/more than one/i);
 assert.match((await f.say('change step 2 to 20')).text,/duplicate/i);
 assert.match((await f.say('change EMA 20 to 50 and change EMA 50 to 20')).text,/EMA 50, EMA 20/);
 assert.match((await f.say('replace step two with WMA 10')).text,/EMA 50, WMA 10/);
 assert.equal(f.state.length,1);
});
test('Rejected edits never move prices to another market or commit a valid prefix',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with EMA 20 and level 2500 and RSI');
 for(const q of ['make that silver and change EMA to 10','change EMA to 10 and change ATR to 50','change EMA to 10 and change step 1 to 35','change EMA to 10 and apply chart setup','change timeframe to silver']){
  assert.match((await f.say(q)).text,/unchanged/i);
  assert.match((await f.say('what do you have so far')).text,/Gold 1h, EMA 20, level 2500/);
 }
 assert.equal(f.state.length,1);
});
test('Pending answer history restores complete turns and invalidates redo after a new answer',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with MA and RSI');
 await f.say('EMA');await f.say('20');
 await f.say('make that silver 15m and change EMA to 50');
 assert.match((await f.say('undo last correction')).text,/Gold 1h, EMA 20/);
 assert.match((await f.say('redo last correction')).text,/Silver 15m, EMA 50/);
 await f.say('undo last setup change');await f.say('undo last answer');
 assert.match((await f.say('30')).text,/period for RSI/i);
 assert.match((await f.say('redo last answer')).text,/no setup change/i);
 assert.match((await f.say('14')).text,/Gold 1h.*EMA 30.*RSI 14/s);
});
test('A correction cannot silently fill the wrong repeated indicator or extend the deadline',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with EMA 20 and EMA and RSI');
 assert.match((await f.say('I meant EMA 21')).text,/more than one/i);
 f.env.time+=29000;
 assert.match((await f.say('change step 1 to 21')).text,/EMA 21, EMA period missing/);
 f.env.time+=1000;
 assert.match((await f.say('undo last correction')).text,/no current question/i);
 assert.equal(f.state.length,1);
});

test('Bounded conversion finds a joint assignment where the nearest individual periods collide',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with EMA 19, EMA 21 and RSI.');
 const rejected=await f.say('Change to 4h keeping durations within 14 percent.');
 assert.match(rejected.text,/No distinct periods.*14%.*smallest whole-percent allowance for 4h is 15%.*30m with EMA 38 .*EMA 42/i);
 assert.match((await f.say('What do you have so far?')).text,/Gold 1h, EMA 19, EMA 21/);
 const accepted=await f.say('Change to 4h keeping durations within 15 percent.');
 assert.match(accepted.text,/Gold 4h with EMA 5 .*5.26%.*EMA 6 .*14.29%/);
 assert.match((await f.say('1')).text,/interval option/);
 assert.match((await f.say('use interval option 1')).text,/Gold 4h, EMA 5, EMA 6, RSI period missing/);
 assert.match((await f.say('fourteen')).text,/preview only.*Gold 4h.*EMA 5.*EMA 6.*RSI 14/is);
 assert.equal(f.state.length,1);
});
test('An exact alternative retains the corrected market, reserved periods and open study',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with EMA 19, EMA 21 and ATR');
 const options=await f.say('Switch to silver 4h keeping duration and change EMA 21 to 38');
 assert.match(options.text,/Silver 15m with EMA 76 .*EMA 38 as requested/);
 assert.doesNotMatch(options.text,/Silver 30m/);
 assert.match((await f.say('use interval option 1')).text,/Silver 15m, EMA 76, EMA 38/);
 assert.match((await f.say('undo last correction')).text,/Gold 1h, EMA 19, EMA 21/);
 assert.match((await f.say('use interval option 1')).text,/no current interval options/i);
});
test('Interval recovery offers expire and cannot survive edits or rejection',async()=>{
 for(const action of ['keep original setup','change EMA to 18','change EMA to 999','expiry']){
  const f=chatChart();
  await f.say('Set up gold 1h with EMA 21 and RSI');
  await f.say('change to 4h keeping duration');
  if(action==='expiry')f.env.time+=30000;else await f.say(action);
  assert.match((await f.say('use interval option 1')).text,/no current (interval options|question)/i);
  assert.equal(f.state.length,1);
 }
});
test('Timeframe options do not round fixed prices or move them to another market',async()=>{
 const f=chatChart();
 await f.say('Set up gold 1h with level 2050 and RSI 21 and EMA');
 assert.match((await f.say('switch to silver 4h keeping durations within 20%')).text,/fixed prices/);
 assert.match((await f.say('review interval options')).text,/no current interval options/i);
 await f.say('change to 4h keeping duration');
 await f.say('use interval option 1');
 assert.match((await f.say('20')).text,/Gold 30m.*2,?050.*RSI 42.*EMA 20/s);
});

function indicatorChart(ind=[],effect){
 const state={market:'xag',frame:'15m',ind:structuredClone(ind)},calls=[];
 const env={now:Date.now,onDesk:()=>true,load:()=>({}),alerts:()=>[],
  snap:()=>({s:JSON.stringify(state),lines:[],x:''}),undesk:x=>Object.assign(state,JSON.parse(x.s)),
  chartState:()=>({...state,ready:true,layout:1,activeChart:1}),
  chart:(market,frame)=>{calls.push('chart');Object.assign(state,{market,frame});return 'OK';},
  desk:s=>{
   calls.push(s.do);
   if(s.do==='ind')for(const item of s.list){
    if(effect?.(state,item)===false)continue;
    const x=state.ind.find(row=>row.t===item.t&&row.p.n===item.n);
    if(x)delete x.off;else state.ind.push({t:item.t,p:{n:item.n}});
   }
   return 'OK';
  }};
 return {env,calls,state,run:q=>T.run(T.plan(q),env)};
}
const indicators42='Set up gold one hour with EMA 20 and RSI 14 and level 2500';
test('Capacity prevents a partial setup before switching market, counting hidden indicators',async()=>{
 const rows=Array.from({length:7},(_,i)=>({t:'sma',p:{n:i+10},off:true}));
 const f=indicatorChart(rows);
 await f.run(indicators42);const result=await f.run('apply chart setup');
 assert.equal(result.ok,false);assert.match(result.text,/1 free indicator.*needs 2/i);
 assert.deepEqual(f.calls,[]);assert.deepEqual(f.state.ind,rows);
});
test('An exact hidden indicator is reactivated without counting a second slot',async()=>{
 const rows=Array.from({length:6},(_,i)=>({t:'sma',p:{n:i+10},off:true}));
 const f=indicatorChart([...rows,{t:'ema',p:{n:20},off:true}]);
 await f.run(indicators42);assert.ok((await f.run('apply chart setup')).ok);
 assert.equal(f.state.ind.length,8);assert.equal(f.state.ind[6].off,undefined);
 assert.deepEqual(f.state.ind.slice(0,6),rows);
});
test('A false indicator success stops subsequent drawing and undo restores the original chart',async()=>{
 for(const mode of ['missing','wrong','hidden']){
  const f=indicatorChart([],({ind},item)=>{
   if(item.t!=='rsi')return;
   if(mode!=='missing')ind.push({t:'rsi',p:{n:mode==='wrong'?12:14},off:mode==='hidden'});
   return false;
  });
  const old=structuredClone(f.state);
  await f.run(indicators42);const outcome=await f.run('apply chart setup');
  assert.equal(outcome.ok,false);assert.match(outcome.text,/could not verify.*RSI 14.*stopped/i);
  assert.match(outcome.text,/2 of 4 done/);
  assert.deepEqual(f.calls,['chart','ind','ind']);
  await f.run('undo');assert.deepEqual(f.state,old);
 }
});
test('Unexpected removal or replacement of a pre-existing study prevents the next edit',async()=>{
 const f=indicatorChart([{t:'sma',p:{n:100}}],({ind})=>{ind[0].p.n=200;});
 await f.run(indicators42);const result=await f.run('apply chart setup');
 assert.equal(result.ok,false);assert.match(result.text,/existing indicator changed/i);
 assert.deepEqual(f.calls,['chart','ind']);
 f.state.ind.push({t:'atr',p:{n:14}});
 assert.equal((await f.run('undo')).ok,false);
 assert.equal(f.state.ind.at(-1).t,'atr');
});

test('A skipped study offers a separate recovery preview that excludes completed work',async()=>{
 let omit=true;
 const f=indicatorChart([],(_,item)=>item.t==='rsi'&&omit?false:undefined);
 await f.run(indicators42);
 const result=await f.run('apply chart setup');
 assert.match(result.text,/preview unfinished chart steps/i);
 const review=await f.run('preview unfinished chart steps');
 assert.match(review.text,/RSI 14.*2,?500/s);assert.doesNotMatch(review.text,/EMA 20/);
 assert.deepEqual(f.calls,['chart','ind','ind']);
 omit=false;
 assert.ok((await f.run('apply chart setup')).ok);
 assert.deepEqual(f.calls,['chart','ind','ind','ind','level']);
 assert.deepEqual(f.state.ind.map(x=>x.t),['ema','rsi']);
});
test('An unexpected parameter change is never queued for blind retry',async()=>{
 const f=indicatorChart([],({ind},item)=>{
  if(item.t==='rsi'){ind.push({t:'rsi',p:{n:12}});return false;}
 });
 await f.run(indicators42);await f.run('apply chart setup');
 assert.equal((await f.run('preview unfinished chart steps')).ok,false);
 assert.deepEqual(f.calls,['chart','ind','ind']);
});
test('Malformed chart settings cannot authorize an unverified period edit',async()=>{
 const f=indicatorChart();
 f.env.snap=()=>({s:'{bad',lines:[],x:''});
 const answer=await f.run('add EMA 20');
 assert.equal(answer.ok,false);assert.deepEqual(f.calls,[]);
});
const occupied42=n=>Array.from({length:n},(_,i)=>({t:'sma',p:{n:i+10},off:true}));
test('An overfull preview explains the choices before asking for approval',async()=>{
 const f=indicatorChart(occupied42(7)),result=await f.run(indicators42);
 assert.match(result.text,/1 free indicator slot.*EMA 20, RSI 14.*fit chart setup keeping EMA 20/);
 assert.doesNotMatch(result.text,/apply chart setup/);
 for(const choice of ['','keeping EMA 20 and RSI 14','keeping EMA 20 and EMA 20','keeping SMA 10','keeping RSI','reserving 2 slots keeping EMA 20']){
   assert.equal((await f.run('fit chart setup '+choice)).ok,false);
 }
 const preview=await f.run('fit chart setup keeping RSI 14');
 assert.match(preview.text,/Left out EMA 20.*approval.*0/);assert.deepEqual(f.calls,[]);
 assert.match((await f.run('edit chart setup undo')).text,/needs 2/);
 assert.match((await f.run('edit chart setup redo')).text,/RSI 14/);
 assert.ok((await f.run('apply chart setup')).ok);
 assert.deepEqual(f.calls,['chart','ind','level']);assert.equal(f.state.ind.at(-1).t,'rsi');
});
test('Leave a spare slot while reusing the requested hidden period and preserving others',async()=>{
 const f=indicatorChart([...occupied42(4),{t:'ema',p:{n:20},off:true},{t:'rsi',p:{n:12},off:true}]);
 await f.run('Set up gold 1h with EMA 20 and ATR 10 and RSI 14 and level 2500');
 const draft=await f.run('fit chart setup reserving 1 slot keeping RSI 14');
 assert.match(draft.text,/Left out ATR 10.*approval.*1.*show hidden EMA 20/s);
 assert.deepEqual(f.calls,[]);assert.ok((await f.run('apply chart setup')).ok);
 assert.equal(f.state.ind.length,7);assert.equal(f.state.ind[4].off,undefined);
 assert.equal(f.state.ind[5].off,true);assert.equal(f.state.ind[6].t,'rsi');
});
test('A full chart can use just matching studies, never an empty selection',async()=>{
 const f=indicatorChart([...occupied42(7),{t:'ema',p:{n:20},off:true}]);
 assert.match((await f.run(indicators42)).text,/using existing only/);
 assert.ok((await f.run('fit chart setup using existing only')).ok);
 assert.ok((await f.run('apply chart setup')).ok);
 assert.equal(f.state.ind.length,8);assert.equal(f.state.ind[7].off,undefined);
 const g=indicatorChart(occupied42(8));await g.run(indicators42);
 assert.equal((await g.run('fit chart setup using existing only')).ok,false);
 assert.deepEqual(g.calls,[]);
});
test('Fitting preserves original expiry and catches changes before both edit and approval',async()=>{
 for(const when of ['edit','approval','expired']){
  const f=indicatorChart(occupied42(7));let time=1000;f.env.now=()=>time;
  await f.run(indicators42);time+=119999;
  if(when==='edit')f.state.ind.pop();
  assert.equal((await f.run('fit chart setup keeping EMA 20')).ok,when!=='edit');
  if(when==='approval')f.state.ind.push({t:'atr',p:{n:14}});
  if(when==='expired')time++;
  assert.equal((await f.run('apply chart setup')).ok,false);assert.deepEqual(f.calls,[]);
 }
});
function fitDialogue(n=7){
 const f=indicatorChart(occupied42(n));
 f.say=q=>T.run(T.planContext(q,f.env)||T.plan(q),f.env);
 return f;
}
const twoAverages42='Set up gold 1h with EMA 20 and EMA 50 and RSI 14 and level 2500';
test('Conversational correction switches back to an omitted indicator while retaining the price level',async()=>{
 const f=fitDialogue();await f.say(indicators42);
 assert.match((await f.say('Keep the R S I.')).text,/Left out EMA 20/);
 assert.match((await f.say('What did you leave out?')).text,/Left out — EMA 20/);
 assert.match((await f.say('Actually, use the other one.')).text,/Left out RSI 14/);
 assert.deepEqual(f.calls,[]);assert.ok((await f.say('apply chart setup')).ok);
 assert.deepEqual(f.calls,['chart','ind','level']);assert.equal(f.state.ind.at(-1).t,'ema');
 assert.equal(T.planContext('keep the RSI',f.env),null);
});
test('Ambiguous family asks for the exact period and suspends approval of the previous choice',async()=>{
 const f=fitDialogue();await f.say(twoAverages42);
 assert.ok((await f.say('the last one')).ok);
 assert.match((await f.say('keep the EMA')).text,/Which EMA.*EMA 20 or EMA 50/);
 assert.equal((await f.say('apply chart setup')).ok,false);
 assert.match((await f.say('the 50 one')).text,/Left out EMA 20, RSI 14/);
 assert.deepEqual(f.calls,[]);assert.ok((await f.say('apply chart setup')).ok);
 assert.deepEqual(f.state.ind.at(-1),{t:'ema',p:{n:50}});
});
test('Multiple alternatives require clarification and retain reserved space',async()=>{
 const f=fitDialogue(6);await f.say(twoAverages42);
 await f.say('fit chart setup reserving 1 slot keeping RSI 14');
 assert.equal((await f.say('use the other one')).ok,false);
 assert.match((await f.say('what fits?')).text,/Room for 1 new study.*EMA 20, EMA 50, RSI 14/);
 assert.match((await f.say('the second one')).text,/approval — 1/);
 assert.ok((await f.say('apply chart setup')).ok);
 assert.equal(f.state.ind.length,7);assert.equal(f.state.ind.at(-1).p.n,50);
});
test('A delayed or copied follow-up cannot revise another preview',async()=>{
 const f=fitDialogue();await f.say(indicators42);
 const old=T.planContext('keep the RSI',f.env);
 assert.equal((await T.run(structuredClone(old),f.env)).ok,false);
 await f.say(twoAverages42);
 assert.equal((await T.run(old,f.env)).ok,false);
 assert.match((await f.say('what fits')).text,/EMA 50/);
 assert.equal(T.planContext('Tell me about the weather',f.env),null);
 assert.equal(T.planContext('the second one',f.env),null);
 assert.deepEqual(f.calls,[]);
});
test('A changed chart invalidates even a read-only follow-up about slots',async()=>{
 const f=fitDialogue();await f.say(indicators42);f.state.ind.pop();
 assert.match((await f.say('what fits')).text,/chart changed/);
 assert.equal(T.planContext('keep RSI',f.env),null);
});
test('The last one refers to the clarification list and queued approvals cannot follow a correction',async()=>{
 const f=fitDialogue();await f.say(twoAverages42);
 await f.say('keep the RSI');
 const approval=T.planContext('apply chart setup',f.env);
 await f.say('actually, keep EMA');
 assert.equal((await f.say('the last one')).ok,true);
 assert.equal((await T.run(approval,f.env)).ok,false);
 assert.deepEqual(f.calls,[]);
 assert.ok((await f.say('apply chart setup')).ok);
 assert.deepEqual(f.state.ind.at(-1),{t:'ema',p:{n:50}});
});
async function learningChart42(){
 const f=fitDialogue();
 f.time=5000;f.access=true;f.env.now=()=>f.time;f.env.goalAccess=()=>f.access;
 assert.ok((await f.say('learn my indicator choices')).ok);
 f.reset=()=>{f.state.ind=occupied42(7);f.time+=100;};
 f.choose=async(label='RSI')=>{
  f.reset();const offered=await f.say(indicators42);
  assert.ok((await f.say('keep '+label)).ok);
  assert.ok((await f.say('apply chart setup')).ok);
  return offered.text;
 };
 return f;
}
test('Matching verified choices offer an explained preview without automatic execution or self-training',async()=>{
 const f=await learningChart42();
 for(let i=0;i<2;i++)assert.doesNotMatch(await f.choose(),/usual choice/);
 f.reset();const count=f.calls.length;
 const preview=await f.say('Set up gold 1h with RSI 14 and EMA 20 and level 2600');
 assert.match(preview.text,/You kept RSI 14.*usual choice/);
 assert.match((await f.say('why that choice?')).text,/Gold 1h.*RSI 14 over EMA 20/i);
 const revised=await f.say('use my usual choice');
 assert.match(revised.text,/RSI 14.*2600.*Left out EMA 20/s);assert.equal(f.calls.length,count);
 assert.ok((await f.say('apply chart setup')).ok);
 assert.equal(f.state.ind.at(-1).t,'rsi');
 assert.equal((await f.say('review my indicator choices')).text.match(/kept RSI 14/g).length,2);
});
test('A conflicting decision immediately suspends the old preference and two new decisions replace it',async()=>{
 const f=await learningChart42();
 await f.choose();await f.choose();
 assert.match(await f.choose('EMA'),/You kept RSI/);
 assert.doesNotMatch(await f.choose('EMA'),/usual choice/);
 f.reset();assert.match((await f.say(indicators42)).text,/You kept EMA 20/);
});
test('Reversing verified work retracts the associated lesson, without learning from cancelled or failed plans',async()=>{
 for(const undo of ['undo','undo chart change']){
  const f=await learningChart42();await f.choose();await f.choose();
  assert.ok((await f.say(undo)).ok);
  f.reset();await f.say(indicators42);await f.say('keep RSI');await f.say('cancel chart setup');
  assert.doesNotMatch((await f.say(indicators42)).text,/usual choice/);
  await f.say('keep RSI');f.env.desk=()=>false;
  assert.equal((await f.say('apply chart setup')).ok,false);
  assert.equal((await f.say('review my indicator choices')).text.match(/kept RSI 14/g).length,1);
 }
});
test('A choice is specific to market, interval, competing periods, space and page',async()=>{
 const f=await learningChart42();await f.choose();await f.choose();f.reset();
 for(const other of [indicators42.replace('gold','silver'),indicators42.replace('one hour','four hours'),indicators42.replace('20','21'),twoAverages42])
  assert.doesNotMatch((await f.say(other)).text,/usual choice/);
 f.state.ind.pop();assert.doesNotMatch((await f.say(indicators42)).text,/usual choice/);
 const other=await learningChart42();assert.doesNotMatch((await other.say(indicators42)).text,/usual choice/);
});
test('Forgetting, privacy changes and expired evidence invalidate pending suggestions',async()=>{
 for(const mode of ['forget my indicator choices','pause learning','expire','private','rollback']){
  const f=await learningChart42();await f.choose();await f.choose();f.reset();
  assert.match((await f.say(indicators42)).text,/usual choice/);
  const pending=T.planContext('use my usual choice',f.env),count=f.calls.length;
  if(mode==='expire')f.time+=1800000;
  else if(mode==='rollback')f.time=0;
  else if(mode==='private')f.access=false;
  else if(mode==='pause learning')T.planContext(mode,f.env);
  else await f.say(mode);
  assert.equal((await T.run(pending,f.env)).ok,false);
  assert.equal(f.calls.length,count);
  assert.doesNotMatch((await f.say(indicators42)).text,/usual choice/);
 }
});
test('A choice from before a learning reset cannot enter the new history',async()=>{
 const f=await learningChart42();await f.say(indicators42);await f.say('keep RSI');
 await f.say('forget my indicator choices');await f.say('learn my indicator choices');
 assert.ok((await f.say('apply chart setup')).ok);
 assert.match((await f.say('review my indicator choices')).text,/No recent/);
 f.access=false;assert.equal((await f.say('learn my indicator choices')).ok,false);
 assert.equal((await f.say('review my indicator choices')).ok,false);
});
test('Expired evidence cannot be used even while the new preview is still fresh',async()=>{
 const f=await learningChart42();
 await f.choose();await f.choose();f.reset();
 f.time=5000+1800000;
 assert.match((await f.say(indicators42)).text,/usual choice/);
 f.time+=120;
 assert.match((await f.say('use my usual choice')).text,/no longer available/);
 assert.match((await f.say('keep EMA')).text,/Left out RSI/);
});
function savedFit42(){
 const data=new Map(),d={time:Date.UTC(2026,3,15,12)};
 const disk={getItem:k=>data.get(k),setItem:(k,v)=>{if(!d.readonly)data.set(k,v);},removeItem:k=>data.delete(k)};
 d.page=(user='owner')=>{
  const f=fitDialogue(),brain=T.brain(user,()=>disk,()=>disk,()=>d.time);
  Object.assign(f.env,{goalAccess:brain.goalAccess,indicatorPrefs:brain.indicatorPrefs,now:()=>d.time});
  f.brain=brain;return f;
 };
 d.seed=async()=>{
  const f=d.page();f.brain.respond('start learning');
  await f.say('learn my indicator choices');await f.say(indicators42);
  await f.say('keep RSI');assert.ok((await f.say('apply chart setup')).ok);return f;
 };
 d.data=data;return d;
}
test('Explicit device save survives a new page without retaining the original price or chart snapshot',async()=>{
 const d=savedFit42(),f=await d.seed();
 assert.doesNotMatch((await d.page().say(indicators42)).text,/saved choice/);
 assert.ok((await f.say('save my last indicator choice')).ok);
 const raw=JSON.parse(d.data.get('aureum.saturn.learning.v2:owner')).indicatorPrefs;
 assert.deepEqual(Object.keys(raw[0]).sort(),['day','frame','kept','key','market']);
 assert.doesNotMatch(JSON.stringify(raw),/2500|sma|lines/i);
 const g=d.page();assert.match((await g.say('show saved indicator choices')).text,/Gold 1h.*RSI 14/);
 const setup=await g.say(indicators42.replace('2500','2600'));
 assert.ok(setup.private);assert.match(setup.text,/saved choice is RSI 14/);
 assert.match((await g.say('why that choice?')).text,/saved RSI 14 over EMA 20/);
 assert.match((await g.say('use my usual choice')).text,/RSI 14.*2600/s);
 assert.deepEqual(g.calls,[]);assert.ok((await g.say('apply chart setup')).ok);
 assert.deepEqual(g.calls,['chart','ind','level']);
});
test('Saved choices respect privacy, market exclusions, account scope and 30 local calendar days',async()=>{
 const d=savedFit42(),f=await d.seed();await f.say('save my last indicator choice');
 assert.equal((await d.page('guest').say('show saved indicator choices')).ok,false);
 for(const [pause,resume] of [['pause learning','resume learning'],['exclude gold from chart learning','include gold in chart learning']]){
  f.brain.respond(pause);assert.doesNotMatch((await d.page().say(indicators42)).text,/saved choice/);
  f.brain.respond(resume);assert.match((await d.page().say(indicators42)).text,/saved choice/);
 }
 d.time+=29*86400000;assert.match((await d.page().say(indicators42)).text,/saved choice/);
 d.time+=86400000;assert.doesNotMatch((await d.page().say(indicators42)).text,/saved choice/);
});
test('Removing saved preferences elsewhere voids outstanding offers and leaves chart state untouched',async()=>{
 for(const erase of ['forget saved indicator choices','forget my indicator choices','forget gold from chart learning','forget habits','forget all learning']){
  const d=savedFit42(),f=await d.seed();await f.say('save my last indicator choice');
  const g=d.page();await g.say(indicators42);
  const pending=T.planContext('use my usual choice',g.env);
  if(erase.endsWith('choices'))assert.ok((await f.say(erase)).ok);else f.brain.respond(erase);
  assert.equal((await T.run(pending,g.env)).ok,false,erase);
  assert.deepEqual(g.calls,[]);assert.doesNotMatch((await d.page().say(indicators42)).text,/saved choice/);
 }
});
test('Storage failures are reported and malformed records cannot supply indicator text or commands',async()=>{
 const d=savedFit42(),f=await d.seed();d.readonly=true;
 assert.equal((await f.say('save my last indicator choice')).ok,false);d.readonly=false;
 await f.say('save my last indicator choice');d.readonly=true;
 assert.equal((await f.say('forget saved indicator choices')).ok,false);
 const key='aureum.saturn.learning.v2:owner',v=JSON.parse(d.data.get(key)),row=v.indicatorPrefs[0];
 v.indicatorPrefs=[{...row,kept:['RSI 14 then apply']},{...row,key:'bad'},{...row,kept:['EMA 500']},{...row,day:row.day+1}];
 d.data.set(key,JSON.stringify(v));
 assert.match((await d.page().say('show saved indicator choices')).text,/No saved/);
});
import {talk35 as speak42} from './helpers/talk.mjs';
async function voiceChoice42(t,saved=true){
 const d=savedFit42(),seed=await d.seed();
 let f;
 if(saved){
  assert.ok((await seed.say('save my last indicator choice')).ok);
  f=d.page();
  if(saved==='conflict'){
   await f.say('learn my indicator choices');
   for(let i=0;i<2;i++){
    await f.say(indicators42);await f.say('keep EMA');await f.say('apply chart setup');
    f.state.ind=occupied42(7);f.calls.length=0;
   }
  }
 }else{
  f=seed;f.state.ind=occupied42(7);
  await f.say(indicators42);await f.say('keep RSI');await f.say('apply chart setup');
  f.state.ind=occupied42(7);f.calls.length=0;
 }
 const p=await speak42(false,{studyBudget:steps=>T.voiceStudyBudget(steps,f.env),
  ask:async(q,check)=>(await T.runVoicePreview(T.plan(q),f.env,check)).text});
 t.after(()=>p.live.dispose());
 const start=await p.voice('Set up gold one hour with EMA twenty and RSI fourteen and level 2600');
 assert.match(start,/draft started/i);
 const warning=await p.voice('Preview it');
 return {f,p,warning,seed,d};
}
test('Spoken saved choices explain and compare a revised draft before submitting only the selected studies',async t=>{
 const {p,f,warning}=await voiceChoice42(t);
 assert.match(warning,/matching saved choice/i);
 assert.match(await p.voice('What do I usually keep?'),/saved RSI 14 over EMA 20/i);
 await p.voice('Keep EMA');
 assert.match(await p.voice('What would change if I use my usual choice?'),/Bring back RSI 14.*Leave out EMA 20/i);
 assert.match(await p.voice('Use my usual choice'),/keeping RSI 14.*left out EMA 20/i);
 assert.deepEqual(p.asked,[]);assert.deepEqual(f.calls,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14 then mark level 2600']);
 assert.deepEqual(f.calls,[]);assert.ok((await f.say('apply chart setup')).ok);
 assert.deepEqual(f.calls,['chart','ind','level']);
});
test('Voice distinguishes temporary habits from explicitly saved choices',async t=>{
 const {p,warning}=await voiceChoice42(t,false);
 assert.match(warning,/pattern in your recent choices/);
 assert.match(await p.voice('Why that choice?'),/last two manual choices kept RSI 14/i);
 assert.match(await p.voice('Use my saved choice'),/don’t have a matching choice/);
 assert.match(await p.voice('Use my usual choice'),/keeping RSI 14/i);
 assert.deepEqual(p.asked,[]);
});
test('Revoking a preference blocks submission or approval without touching the chart',async t=>{
 for(const stage of ['draft','approval']){
  const {f,p,seed}=await voiceChoice42(t);
  await p.voice('Use my usual choice');
  if(stage==='approval')await p.voice('Preview it');
  await seed.say('forget saved indicator choices');
  if(stage==='draft'){
   assert.match(await p.voice('Preview it'),/unavailable/i);assert.deepEqual(p.asked,[]);
  }else assert.equal((await f.say('apply chart setup')).ok,false);
  assert.deepEqual(f.calls,[]);
 }
});
test('An explicit spoken correction supersedes the saved selection without changing device preferences',async t=>{
 const {f,p,seed}=await voiceChoice42(t);
 await p.voice('Use my usual choice');await p.voice('Actually keep the EMA');
 assert.match((await seed.say('show saved indicator choices')).text,/kept RSI 14/);
 await seed.say('forget saved indicator choices');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2600']);
 assert.ok((await f.say('apply chart setup')).ok);
});
test('A revoked preference during execution stops later indicators and marks',async t=>{
 const {p,f,seed}=await voiceChoice42(t);
 await p.voice('Use my usual choice');await p.voice('Preview it');
 const original=f.env.chart;
 f.env.chart=(...args)=>{
  const result=original(...args);seed.brain.indicatorPrefs('clear');return result;
 };
 const answer=await f.say('apply chart setup');
 assert.equal(answer.ok,false);assert.deepEqual(f.calls,['chart']);
});
test('A saved selection remains available by name when recent decisions disagree',async t=>{
 const {p}=await voiceChoice42(t,'conflict');
 assert.match(await p.voice('Compare my saved and recent choices'),/Saved, RSI 14.*Recent, EMA 20/i);
 assert.match(await p.voice('Use my usual choice'),/Keeping EMA 20/);
 assert.match(await p.voice('Use my saved choice'),/Keeping RSI 14/);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14 then mark level 2600']);
});
async function conflict42(){
 const d=savedFit42(),seed=await d.seed();await seed.say('save my last indicator choice');
 const f=d.page();await f.say('learn my indicator choices');
 for(let i=0;i<2;i++){
  await f.say(indicators42);await f.say('keep EMA');await f.say('apply chart setup');
  f.state.ind=occupied42(7);f.calls.length=0;
 }
 const preview=await f.say(indicators42);
 return {f,seed,d,preview};
}
test('Chat compares conflicting choices and switches the source without applying a preview',async()=>{
 const {f,preview}=await conflict42();
 assert.match(preview.text,/saved choice differs/);
 assert.match((await f.say('Compare my saved and recent choices')).text,/Saved on this device — RSI 14.*Recent choices — EMA 20/);
 await f.say('use my usual choice');
 assert.match((await f.say('what would change if I use my saved choice?')).text,/Bring back RSI 14.*Leave out EMA 20/);
 assert.match((await f.say('use my saved choice')).text,/Left out EMA 20/);
 assert.match((await f.say('why that choice?')).text,/You saved RSI 14/);
 assert.match((await f.say('what changes if I use my usual choice?')).text,/Bring back EMA 20.*Leave out RSI 14/);
 assert.deepEqual(f.calls,[]);
 assert.ok((await f.say('apply chart setup')).ok);assert.equal(f.state.ind.at(-1).t,'rsi');
});
test('A stale saved preference stops full, partial, edited and restored previews',async()=>{
 for(const edit of ['none','stage','edit','redo']){
  const {f,seed}=await conflict42();
  await f.say('use my saved choice');
  if(edit==='stage')assert.ok((await f.say('apply next chart step')).ok);
  if(edit==='edit')assert.ok((await f.say('edit chart setup append mark level 2800')).ok);
  if(edit==='redo'){
   await f.say('edit chart setup undo');
   assert.ok((await f.say('edit chart setup redo')).ok);
  }
  await seed.say('forget saved indicator choices');
  const result=await f.say('apply chart setup');
  assert.equal(result.ok,false,edit);assert.match(result.text,/preference changed/i);
  assert.deepEqual(f.calls,edit==='stage'?['chart']:[]);
 }
});
test('Revoking a stored choice during a typed chart switch prevents the next step',async()=>{
 const {f,seed}=await conflict42();
 await f.say('use my saved choice');
 const chart=f.env.chart;
 f.env.chart=(...args)=>{const result=chart(...args);seed.brain.indicatorPrefs('clear');return result;};
 const outcome=await f.say('apply chart setup');
 assert.equal(outcome.ok,false);assert.deepEqual(f.calls,['chart']);
});
test('Choosing a different study manually releases the saved preference dependency',async()=>{
 const {f,seed}=await conflict42();
 await f.say('use my saved choice');await f.say('actually, keep EMA');
 await seed.say('forget saved indicator choices');
 assert.ok((await f.say('apply chart setup')).ok);
 assert.equal(f.state.ind.at(-1).t,'ema');
});
test('A missing choice never falls back silently to the other source, and comparisons are read-only',async()=>{
 const {f,seed}=await conflict42();await f.say('use my usual choice');
 await seed.say('forget saved indicator choices');
 assert.equal((await f.say('use my saved choice')).ok,false);
 assert.equal((await f.say('apply chart setup')).ok,false);
 assert.deepEqual(f.calls,[]);await f.say('review chart setup');
 assert.match((await f.say('what would change if I use my usual choice?')).text,/already matches/);
 assert.ok((await f.say('apply chart setup')).ok);
});
async function catalogue42(){
 const d=savedFit42(),seed=await d.seed();
 await seed.say('save my last indicator choice');
 seed.state.ind=occupied42(7);
 await seed.say(indicators42.replace('gold','silver'));
 await seed.say('keep EMA');await seed.say('apply chart setup');
 assert.ok((await seed.say('save my last indicator choice')).ok);
 return {d,f:d.page(),seed};
}
test('The numbered list explains a preference, its hidden matches and original expiry date',async()=>{
 const {f,d}=await catalogue42();
 const list=await f.say('show saved indicator choices');
 assert.match(list.text,/1\. Silver 1h.*2\. Gold 1h/s);
 assert.ok(list.private);
 const details=await f.say('inspect saved indicator choice 2');
 assert.match(details.text,/Gold 1h.*Kept RSI 14.*EMA 20.*hidden — none.*2026-05-15/);
 assert.deepEqual(f.calls,[]);
 d.time+=120000;
 assert.equal((await f.say('inspect saved indicator choice 2')).ok,false);
});
test('Comparing a changed chart diagnoses the interval, competing periods and space without editing it',async()=>{
 const {f}=await catalogue42();f.state.ind.pop();
 await f.say('Set up gold four hours with EMA 21 and ATR 10 and RSI 14');
 await f.say('show saved indicator choices');
 const delta=await f.say('compare saved indicator choice 2 with this setup');
 assert.match(delta.text,/Interval changed from 1h to 4h.*Free slots changed from 1 to 2.*removed.*EMA 20.*added.*EMA 21.*ATR 10/);
 assert.deepEqual(f.calls,[]);
 assert.match((await f.say('review chart setup')).text,/EMA 21/);
});
test('A newly hidden study explains a mismatch and a changed snapshot invalidates the comparison',async()=>{
 const {f}=await catalogue42();
 f.state.ind[0]={t:'ema',p:{n:20},off:true};
 await f.say(indicators42);await f.say('show saved indicator choices');
 assert.match((await f.say('compare saved indicator choice 2 with this setup')).text,/Reused studies added.*EMA 20.*Hidden studies to show added.*EMA 20/);
 f.state.ind.pop();
 assert.equal((await f.say('compare saved indicator choice 2 with this setup')).ok,false);
});
test('Replacing a numbered selection requires confirmation and preserves other markets and original expiry',async()=>{
 const {f,d}=await catalogue42();d.time+=86400000;
 await f.say('show saved indicator choices');
 assert.match((await f.say('change saved indicator choice 2 to EMA 20')).text,/replace RSI 14 with EMA 20/);
 assert.match((await d.page().say(indicators42)).text,/saved choice is RSI 14/);
 assert.ok((await f.say('confirm indicator change')).ok);
 const g=d.page();assert.match((await g.say(indicators42)).text,/saved choice is EMA 20/);
 assert.match((await g.say('show saved indicator choices')).text,/1\. Silver.*2\. Gold/s);
 assert.match((await g.say('inspect saved indicator choice 2')).text,/2026-05-15/);
 assert.deepEqual(f.calls,[]);
});
test('Invalid selections cannot commit a pending valid change, and cancellation preserves all preferences',async()=>{
 const {f}=await catalogue42();
 for(const labels of ['EMA 20 and RSI 14','RSI 15','RSI 14 and RSI 14','EMA 20 then apply']){
  await f.say('show saved indicator choices');await f.say('forget saved indicator choice 1');
  assert.equal((await f.say('change saved indicator choice 2 to '+labels)).ok,false);
  assert.equal((await f.say('confirm indicator change')).ok,false);
 }
 await f.say('forget saved indicator choice 1');await f.say('cancel indicator change');
 assert.equal((await f.say('confirm indicator change')).ok,false);
 assert.equal(f.brain.indicatorPrefs('list').length,2);
});
test('Selective removal targets only the reviewed record and refuses delayed or copied confirmations',async()=>{
 const {f,d}=await catalogue42();await f.say('show saved indicator choices');
 await f.say('forget saved indicator choice 1');
 const confirm=T.planContext('confirm indicator change',f.env);
 assert.equal((await T.run(structuredClone(confirm),f.env)).ok,false);
 await f.say('forget saved indicator choice 2');
 assert.equal((await T.run(confirm,f.env)).ok,false);
 assert.ok((await f.say('confirm indicator change')).ok);
 assert.deepEqual(d.page().brain.indicatorPrefs('list').map(r=>r.market),['xag']);
 assert.deepEqual(f.calls,[]);
});
test('An intervening change on another page or a change of topic invalidates numbered confirmation',async()=>{
 for(const action of ['other','topic','clock','privacy']){
  const {f,d,seed}=await catalogue42();
  await f.say('show saved indicator choices');await f.say('forget saved indicator choice 2');
  if(action==='other')seed.brain.respond('forget silver from chart learning');
  if(action==='topic')T.planContext('what is the weather',f.env);
  if(action==='clock')d.time-=10;
  if(action==='privacy')seed.brain.respond('pause learning');
  assert.equal((await f.say('confirm indicator change')).ok,false,action);
  if(action==='privacy')seed.brain.respond('resume learning');
  assert.ok(d.page().brain.indicatorPrefs('list').some(r=>r.market==='xau'));
 }
});
