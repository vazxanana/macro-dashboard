import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {talk35} from './helpers/talk.mjs';
const avatar=readFileSync(new URL('../assets/companion-avatar.js',import.meta.url),'utf8');
function setup(window){
 window.window=window;
 runInNewContext(avatar,{window});
}
test('Talk speaks chart initials and the full ATR name without altering submitted chart commands',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 const result=await p.voice('Set up gold 1h with EMA twenty and WMA fifty and RSI fourteen and ATR ten');
 assert.match(result,/E M A 20.*W M A 50.*R S I 14.*average true range 10/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add wma 50 then add rsi 14 then add atr 10']);
});
test('The playback formatter preserves decimals and identifiers in mixed-case study labels',()=>{
 const w={};setup(w);
 const say=w.AureumCompanionAvatar.pronounceStudies;
 assert.equal(say('EMAs, ema/SMA, hma, vwap, ATR 14, atr 10, ema_20, RSI2, 27,150.25'),'E M As, E M A/S M A, H M A, vee wap, average true range 14, average true range 10, ema_20, RSI2, 27,150.25');
});
test('An acoustic echo transcript of expanded initials does not become a new chart request',async t=>{
 const p=await talk35(false,{setup});t.after(()=>p.live.dispose());
 p.live.reply('Compare ema 20 with wma 50 and atr 10.');
 await p.voice('Compare E M A 20 with W M A 50 and average true range 10.');
 assert.deepEqual(p.asked,[]);
 await p.voice('Set up silver 15m with RSI fourteen');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add rsi 14']);
});
function quickReply(p,manual=false,steady=false){
 p.scheduled.get(260)?.();p.spoken.length=0;
 for(let i=0;i<30;i++)p.feed(.001,33);
 for(let x of [540,810,1090,970,720,810,690,520]){
  if(steady)x=700;
  p.feed(x/32768,x);
 }
 if(manual)p.elements.find(e=>e.dataset.action==='send').onclick();
 else for(let i=0;i<30;i++)p.feed(.001,33);
}
async function quickSession(t,options={}){
 const p=await talk35(false,{frameSize:320,speechChart:options.chartState,...options});t.after(()=>p.live.dispose());
 return p;
}
test('A brief period answer settles an offered pair but cannot replace the choices or issue a command',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA five or ten and RSI 14');
 for(const text of ['Yes','Six','Five then approve drawing','Five']){
  const count=p.requests.length;
  quickReply(p);assert.equal(p.requests.length,count+1);
  p.requests.at(-1).finish(text);await p.flush();
  assert.match(p.spoken.join(' '),text==='Five'?/draft started.*ema 5/i:/missed.*5.*10/i);
  assert.deepEqual(p.asked,[]);
 }
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 5 then add rsi 14']);
});
test('A manually finished short acronym confirms only the one offered study',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with Emma twenty');
 quickReply(p,false,true);assert.equal(p.requests.length,1);
 for(const text of ['SMA','E M A and remember this pronunciation','E M A']){
  const count=p.requests.length;
  quickReply(p,true);assert.equal(p.requests.length,count+1);
  p.requests.at(-1).finish(text);await p.flush();
  assert.match(p.spoken.join(' '),text==='E M A'?/draft started/i:/missed.*E M A/i);
 }
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20']);
});
test('Brief audio stays local for open-ended, multi-step and price decisions',async t=>{
 for(const phrase of ['moving average fifty','EMA five or ten and RSI ten or twenty','level','Emma twenty and level']){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with '+phrase);
  quickReply(p);assert.equal(p.requests.length,1);assert.deepEqual(p.asked,[]);
 }
});
test('Brief follow-ups recheck the panel and discard speech gaps before accepting answers',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await quickSession(t,{chartState:()=>state});
 const start='Set up this chart with EMA five or ten';
 await p.voice(start);quickReply(p);state.activeChart=2;
 p.requests.at(-1).finish('Five');await p.flush();
 assert.match(p.spoken.join(' '),/changed or expired/i);
 await p.voice(start);quickReply(p);
 p.requests.at(-1).finish('Five [inaudible]');await p.flush();
 assert.doesNotMatch(await p.voice('Five'),/draft started/i);
 assert.ok(!p.asked.some(q=>q.startsWith('preview chart setup')));
});
function fullAnswer(p){
 p.scheduled.get(260)?.();p.spoken.length=0;p.speak();
 return p.requests.at(-1);
}
test('An isolated timeout repeats the outstanding question and ignores the late transcript',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold one hour with EMA and RSI');
 await p.voice('EMA twenty');
 const lost=fullAnswer(p);
 p.scheduled.get(8000)();await p.flush();
 assert.ok(lost.signal.aborted);
 assert.match(p.spoken.join(' '),/timed out.*period.*R S I/i);
 lost.finish('Fifty then approve drawing');await p.flush();
 assert.equal(p.requests.length,3);assert.deepEqual(p.asked,[]);
 await p.voice('Fourteen');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('A single offline answer keeps a focused question without uploading or replaying the recording',async t=>{
 let nav;
 const p=await quickSession(t,{setup:w=>{nav=w.navigator;}});
 await p.voice('Set up gold one hour with Emma twenty and RSI fourteen');
 nav.onLine=false;fullAnswer(p);await p.flush();
 assert.equal(p.requests.length,1);assert.match(p.spoken.join(' '),/offline.*study 1/i);
 nav.onLine=true;
 await p.voice('EMA');await p.voice('Preview it');
 assert.equal(p.requests.length,3);
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('Rate limited setup keeps the original deadline and avoids uploads during a short cooldown',async t=>{
 let now=1000;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await p.voice('Set up gold 1h with EMA ten or twenty');
 fullAnswer(p).finish('Twenty',429,'12');await p.flush();
 assert.match(p.spoken.join(' '),/12 seconds.*10.*20/i);
 now+=5000;fullAnswer(p);await p.flush();assert.equal(p.requests.length,2);
 assert.match(p.spoken.join(' '),/7 seconds/i);
 now+=7000;await p.voice('Ten');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10']);
});
test('Rate limits that consume the remaining decision window disarm the question immediately',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA ten or twenty');
 fullAnswer(p).finish('Ten',429,'30');await p.flush();
 assert.match(p.spoken.join(' '),/expire before then/i);
 quickReply(p);assert.equal(p.requests.length,2);assert.deepEqual(p.asked,[]);
});
test('A timeout cannot extend an expired question or carry it onto a different panel',async t=>{
 let now=1000;
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await quickSession(t,{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 for(const change of [()=>state.activeChart++,()=>now+=30000]){
  await p.voice('Set up this chart with Emma twenty');
  fullAnswer(p);change();p.scheduled.get(8000)();await p.flush();
  assert.match(p.spoken.join(' '),/changed or expired/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('Repeated timeouts disarm the pending setup and no overlapping phrase can survive a lost recording',async t=>{
 for(const overlap of [false,true]){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with EMA five or ten');
  fullAnswer(p);
  const timeout=p.scheduled.get(8000);
  if(overlap)fullAnswer(p).finish('Five');
  timeout();await p.flush();
  if(!overlap){fullAnswer(p);p.scheduled.get(8000)();await p.flush();}
  const count=p.requests.length;
  quickReply(p);assert.equal(p.requests.length,count);assert.deepEqual(p.asked,[]);
 }
});
test('An inline correction repairs one study period without disturbing its neighbors',async t=>{
 const p=await quickSession(t);
 assert.match(await p.voice('Set up gold 1h with EMA ten, sorry, twenty and RSI fourteen'),/draft started.*ema 20.*rsi 14/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('A false start in the last period answer keeps only the corrected number',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and RSI');
 assert.match(await p.voice('Fourteen, no, I meant twenty-one'),/draft started.*ema 20.*rsi 21/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 21']);
});
test('A pause after I meant keeps the whole unfinished answer without accepting the first number',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with RSI fourteen or forty');
 assert.equal(await p.voice('Fourteen, no, I meant...'),'');
 assert.ok(p.scheduled.has(2300));
 assert.match(await p.voice('Forty'),/draft started.*rsi 40/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 40']);
});
test('Abandoned repairs repeat the original question and never choose the false start',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and RSI');
 await p.voice('Fourteen, sorry, I meant');
 p.scheduled.get(2300)();await p.flush();
 assert.match(p.spoken.join(' '),/period.*R S I/i);
 await p.voice('Seven');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 7']);
});
test('An inline correction cannot smuggle an action or rewrite multiple studies',async t=>{
 const p=await quickSession(t);
 for(const bad of ['ten, sorry, RSI twenty','ten, sorry, twenty and approve drawing','ten and fifty, sorry, twenty','ten, sorry, twenty, sorry, thirty','ten, sorry, twenty and EMA twenty']){
  assert.match(await p.voice('Set up gold 1h with EMA '+bad),/couldn’t verify/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('A split correction in the initial chart request accepts the replacement and later studies',async t=>{
 const p=await quickSession(t);
 assert.equal(await p.voice('Set up gold 1h with EMA ten, sorry, I meant...'),'');
 assert.ok(p.scheduled.has(2300));
 assert.match(await p.voice('Twenty and RSI fourteen'),/draft started.*ema 20.*rsi 14/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('A lost initial correction keeps earlier studies and requests the replacement without reusing its original value',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with RSI fourteen and EMA ten, I meant');
 p.scheduled.get(2300)();await p.flush();
 assert.match(p.spoken.join(' '),/period.*E M A/i);
 await p.voice('Twenty');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add rsi 14 then add ema 20']);
});
test('The initial chart identity is fixed across a pause even when the new panel shows the same market',async t=>{
 for(const end of ['and','I meant']){
  const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
  const p=await quickSession(t,{chartState:()=>state});
  await p.voice('Set up this chart with EMA ten '+end);
  state.activeChart=2;
  assert.match(await p.voice(end==='and'?'RSI fourteen':'Twenty'),/setup changed or expired/i);
  assert.deepEqual(p.asked,[]);
  assert.match(await p.voice('Set up this chart with EMA twenty'),/draft started/i);
 }
});
test('A late correction cannot join an old setup and start a new draft',async t=>{
 let now=500;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await p.voice('Set up gold 1h with EMA ten I meant');
 const request=fullAnswer(p);now+=30000;request.finish('Twenty');await p.flush();
 assert.match(p.spoken.join(' '),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('A request for this chart remains bound to the panel where speech began, before transcription',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await quickSession(t,{chartState:()=>state});
 const r=fullAnswer(p);state.activeChart=2;
 r.finish('Could you set up this chart with EMA twenty');await p.flush();
 assert.match(p.spoken.join(' '),/changed or expired/i);
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('Set up this chart with RSI fourteen'),/draft started/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14']);
});
test('Out-of-order transcript completion cannot bind the first fragment to the second market',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:1};
 const p=await quickSession(t,{chartState:()=>state});
 const first=fullAnswer(p);state.market='silver';const second=fullAnswer(p);
 second.finish('RSI fourteen');await p.flush();
 first.finish('Set up the current chart with EMA twenty and');await p.flush();
 assert.match(p.spoken.join(' '),/changed or expired/i);
 assert.deepEqual(p.asked,[]);
});
test('A current-chart draft started empty cannot move to a different panel when populated later',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await quickSession(t,{chartState:()=>state});
 await p.voice('Start voice setup for current chart');
 await p.voice('Add RSI fourteen');
 state.activeChart=2;
 assert.match(await p.voice('Preview it'),/unavailable|changed/i);
 assert.deepEqual(p.asked,[]);
 state.activeChart=1;await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14']);
});
async function parked40(t){
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2,indicators:[]};
 const p=await quickSession(t,{chartState:()=>state});
 await p.voice('Set up this chart with EMA twenty');
 await p.voice('Add voice panel silver 1h');
 assert.match(await p.voice('Park voice comparison'),/comparison parked/i);
 state.activeChart=2;
 return {p,state};
}
test('A parked chart comparison retains panel identity and explains how to restore it',async t=>{
 const {p,state}=await parked40(t);
 assert.match(await p.voice('Check parked comparison'),/original panel changed/i);
 assert.match(await p.voice('Resume parked comparison'),/original panel changed/i);
 state.activeChart=1;
 assert.match(await p.voice('Resume parked comparison'),/resumed/i);
 state.activeChart=2;
 assert.match(await p.voice('Check voice target'),/return to the original gold/i);
 assert.deepEqual(p.asked,[]);
});
test('Explicit comparison transfer checks the spoken destination and pins the resumed draft to it',async t=>{
 const {p,state}=await parked40(t);
 const request=fullAnswer(p);state.activeChart=1;
 request.finish('Resume parked comparison on current chart');await p.flush();
 assert.match(p.spoken.join(' '),/changed or expired/i);
 state.activeChart=2;
 assert.match(await p.voice('Resume parked comparison on current chart'),/resumed/i);
 assert.match(await p.voice('Check voice target'),/matches/i);
 state.activeChart=1;
 assert.match(await p.voice('Check voice target'),/original panel changed/i);
 assert.match(await p.voice('Preview voice comparison'),/unavailable/i);
 assert.deepEqual(p.asked,[]);
 state.activeChart=2;await p.voice('Preview voice comparison');
 assert.deepEqual(p.asked,['preview comparison studies for gold 1h versus silver 1h using ema 20']);
});
test('A chart preview guard cannot revive when the original panel returns after expiry',async t=>{
 let now=500;
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const checks=[];
 const p=await quickSession(t,{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now;}};},
  ask:async(q,check)=>{
   checks.push(check(),check('running'));state.activeChart=2;
   checks.push(check(),check('running'));state.activeChart=1;now+=120000;
   checks.push(check(),check('running'));return 'Done.';
  }});
 await p.voice('Set up this chart with EMA twenty');
 await p.voice('Preview it');
 assert.deepEqual(checks,[true,true,false,false,false,false]);
});
async function rhythmic40(p,text,gap=4,tail=23){
 p.scheduled.get(260)?.();p.spoken.length=0;
 const before=p.requests.length;
 const feed=(n,x)=>{for(let i=0;i<n;i++)p.feed(x,1);};
 feed(10,.09);
 if(gap)for(let i=0;i<3;i++){feed(gap,0);feed(10,.09);}
 feed(tail-1,0);assert.equal(p.requests.length,before);
 feed(1,0);assert.equal(p.requests.length,before+1);
 p.requests.at(-1).finish(text);await p.flush();
 return p.spoken.join(' ');
}
test('A completed local setup teaches adaptive endpoint detection without needing a chat request',async t=>{
 const p=await quickSession(t);
 await p.voice('Adapt to my pauses');
 await rhythmic40(p,'Set up gold 1h with EMA twenty and RSI fourteen');
 assert.match(await rhythmic40(p,'Check talk speed',0,14),/no completed.*280 milliseconds/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Reset talk timing');
 assert.match(await rhythmic40(p,'Check talk speed',0,23),/460 milliseconds/i);
});
test('Rejected chart requests do not teach the pause model or create a timing record',async t=>{
 const p=await quickSession(t);
 await p.voice('Adapt to my pauses');
 await rhythmic40(p,'Set up gold 1h with EMA twenty and buy gold');
 assert.match(await p.voice('Check setup speed'),/no completed/i);
 assert.match(await p.voice('Check talk speed'),/460 milliseconds/i);
 assert.deepEqual(p.asked,[]);
});
test('Draft, preview and general chat readiness are measured separately and cleared together',async t=>{
 let now=100;
 const p=await quickSession(t,{setup:w=>{w.performance={now:()=>now};},ask:async()=>{now+=380;return 'Done.';}});
 const local=fullAnswer(p);now+=250;local.finish('Set up gold 1h with EMA twenty');await p.flush();
 const preview=fullAnswer(p);now+=110;preview.finish('Preview it');await p.flush();
 assert.match(await p.voice('Check setup speed'),/local chart draft.*710 milliseconds.*transcription 250 milliseconds/i);
 assert.match(await p.voice('Check preview speed'),/chart preview.*950 milliseconds.*reply preparation 380 milliseconds/i);
 assert.match(await p.voice('Check talk speed'),/no completed/i);
 await p.voice('Reset talk timing');
 assert.match(await p.voice('Check setup speed'),/no completed/i);
 assert.match(await p.voice('Check preview speed'),/no completed/i);
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20']);
});
test('Checking voice speed mid-question leaves the original study and period intact',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with Emma twenty and RSI');
 await p.voice('Check setup speed');await p.voice('EMA');
 await p.voice('Check talk speed');await p.voice('Fourteen');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('Changing pace replays the open question at the requested speed without resubmitting the setup',async t=>{
 const changes=[],spoken=[];
 const player={quiet(){},pace(delta){changes.push(delta);return true;},aloud(text,done){spoken.push(text);done(true);return true;}};
 const p=await quickSession(t,{player});
 await p.voice('Set up gold 1h with EMA twenty or fifty');
 spoken.length=0;await p.voice('Speak slower');
 assert.deepEqual(changes,[-1]);assert.match(spoken.join(' '),/20.*digits.*50/i);
 await p.voice('Twenty');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20']);
});
test('Switching pause preferences and an unavailable voice retain unanswered studies',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with Emma twenty and RSI');
 await p.voice('Adapt to my pauses');
 assert.match(await p.voice('Use Michael’s voice'),/load the neural voice/i);
 await p.voice('EMA');await p.voice('Speed up Talk');await p.voice('Fourteen');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14']);
});
test('A saved neural style and adaptive startup can be recalled without downloading or carrying over a question',async t=>{
 let selected,ready=true;
 const played=[];
 const player={quiet(){},aloud(text,done){played.push(text);done(true);return true;},natural:{
  choose(id){if(!ready)return false;selected=id;return true;},state:()=>({selected,ready}),load(){assert.fail('unexpected download');}
 }};
 const p=await quickSession(t,{player});
 await p.voice('Use Michael’s voice');await p.voice('Adapt voice startup');await p.voice('Remember my Talk settings');
 await p.voice('Use Heart voice');assert.equal(selected,'af_heart');
 await p.voice('Check saved Talk settings');assert.match(played.at(-1),/michael.*adaptive voice startup/i);
 await p.voice('Restore my Talk settings');assert.equal(selected,'am_michael');
 await p.voice('Use George voice');ready=false;
 await p.voice('Restore my Talk settings');assert.equal(selected,'bm_george');assert.match(played.at(-1),/unavailable/i);
 ready=true;p.live.end();await p.start();assert.equal(selected,'am_michael');
 assert.deepEqual(p.asked,[]);
});
test('Preference changes cannot extend a pending deadline or revive a cancelled setup',async t=>{
 let now=100;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 const start='Set up gold 1h with RSI';
 await p.voice(start);now+=29000;await p.voice('Give me longer pauses');now+=1000;
 assert.match(await p.voice('Fourteen'),/expired/i);
 await p.voice(start);await p.voice('Use quick pauses');await p.voice('Cancel');
 assert.doesNotMatch(await p.voice('Fourteen'),/draft started/i);
});
async function pack40(t){
 const storage=new Map(),played=[];
 const state={ready:true,busy:false,selected:null};
 let poll,loads=0;
 const player={quiet(){},wake(){},aloud(text,done){played.push([state.selected,text]);done(true);return true;},
  natural:{choose(id){if(!state.ready)return false;state.selected=id;return true;},state:()=>state,
   saved:async()=>true,restore(){loads++;state.busy=true;},load(){assert.fail('unexpected download');}}};
 const p=await quickSession(t,{player,setup:w=>{
  w.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  w.setInterval=fn=>{poll=fn;return 1;};
 }});
 await p.voice('Use Michael’s voice');
 return {p,state,played,loads:()=>loads,finish:()=>{state.ready=true;state.busy=false;poll();}};
}
test('An unloaded cached pack restores the saved preset even when the last audition was different',async t=>{
 const {p,state,loads,finish}=await pack40(t);
 await p.voice('Remember my Talk settings');await p.voice('Use Heart voice');
 assert.equal(state.selected,'af_heart');
 p.live.end();state.ready=false;state.selected=null;
 await p.start();await p.flush();
 assert.equal(loads(),1);finish();
 assert.equal(state.selected,'am_michael');
 assert.deepEqual(p.asked,[]);
});
test('An installed neural player can report and test local speech without native voices',async t=>{
 const {p,played,loads}=await pack40(t);
 await p.voice('Check voice status');
 assert.match(played.at(-1)[1],/local neural playback.*michael.*0 local English/i);
 await p.voice('Test local audio');
 assert.match(played.at(-1)[1],/neural audio check/i);
 assert.equal(loads(),0);assert.deepEqual(p.asked,[]);
});
test('Fast local mode keeps a ready neural voice audible when no native English voice exists',async t=>{
 const {p,played,state,loads}=await pack40(t);
 await p.voice('Use fast local voice');
 assert.match(played.at(-1)[1],/installed neural voice/i);
 p.live.reply('Gold chart ready.');
 assert.deepEqual(played.at(-1),['am_michael','Gold chart ready.']);
 await p.voice('Repeat using local voice');
 assert.deepEqual(played.at(-1),['am_michael','Gold chart ready.']);
 const count=played.length;
 state.ready=false;state.selected=null;p.live.reply('No cloud fallback.');
 assert.equal(played.length,count);assert.equal(loads(),0);assert.deepEqual(p.asked,[]);
});
test('Saving fast local mode preserves the available on-device neural fallback on the next call',async t=>{
 const {p,played,loads}=await pack40(t);
 await p.voice('Use fast local voice');await p.voice('Remember my Talk settings');
 p.live.end();await p.start();p.live.reply('Ready again.');
 assert.deepEqual(played.at(-1),['am_michael','Ready again.']);assert.equal(loads(),0);
});
test('Local-only mode reopens the cached preset without switching to studio or using the latest audition',async t=>{
 const {p,state,loads,finish,played}=await pack40(t);
 await p.voice('Use fast local voice');await p.voice('Remember my Talk settings');
 await p.voice('Use Heart voice');assert.equal(state.selected,'af_heart');
 p.live.end();state.ready=false;state.selected=null;
 await p.start();await p.flush();
 assert.equal(loads(),1);finish();
 assert.equal(state.selected,'am_michael');
 p.live.reply('Local chart ready.');
 assert.deepEqual(played.at(-1),['am_michael','Local chart ready.']);
 const count=played.length;
 state.ready=false;state.selected=null;p.live.reply('Do not switch to studio.');
 assert.equal(played.length,count);assert.deepEqual(p.asked,[]);
});
test('An evicted cache entry between discovery and restore cannot initiate a voice download',async()=>{
 const source=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
 let missing=false,fetches=0;
 const window={crypto:{subtle:{}}};
 const caches={open:async()=>({match:async()=>missing?null:{}})};
 runInNewContext(source,{window,caches,AbortController,Worker:class{},AudioContext:class{},fetch:async()=>{fetches++;throw Error('network');},setTimeout,clearTimeout});
 const voice=window.AureumNeural.create();
 assert.equal(await voice.saved(),true);
 missing=true;
 await assert.rejects(voice.installCached(()=>{}),/incomplete cached/i);
 assert.equal(fetches,0);assert.equal(voice.ready(),false);voice.dispose();
});
test('A late cached load cannot select a voice after the user ends the call',async t=>{
 const {p,state,loads,finish}=await pack40(t);
 await p.voice('Remember my Talk settings');p.live.end();
 state.ready=false;state.selected=null;
 await p.start();await p.flush();assert.equal(loads(),1);
 p.live.end();finish();
 assert.equal(state.selected,null);assert.deepEqual(p.asked,[]);
});
test('Separate digits in a full request leave just the ambiguous period open',async t=>{
 const p=await quickSession(t);
 assert.match(await p.voice('Set up gold 1h with EMA twenty and RSI one four and ATR ten'),/which period.*R S I/i);
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('Digits one four'),/draft started.*ema 20.*rsi 14.*atr 10/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then add atr 10']);
});
test('Explicit digits with a homophone keep the period question open until a clear answer',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA and RSI fourteen');
 assert.match(await p.voice('Digits to oh'),/unsure.*E M A/i);
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('Digits two O'),/draft started.*ema 20.*rsi 14/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14']);
});
test('Digit recovery refuses leading zero, more than three digits and embedded actions',async t=>{
 const p=await quickSession(t);
 for(const bad of ['zero one','one four two zero','one four then approve drawing']){
  assert.match(await p.voice('Set up gold 1h with EMA '+bad),/couldn’t verify/i);
 }
 await p.voice('Set up gold 1h with EMA');
 assert.match(await p.voice('Digits to oh then approve drawing'),/no draft started/i);
 assert.deepEqual(p.asked,[]);
});
test('An explicit period accepts O for zero in a three-digit setup without treating it as a bare number',async t=>{
 const p=await quickSession(t);
 assert.match(await p.voice('Set up gold 1h with EMA digits two O O and RSI fourteen'),/draft started.*ema 200.*rsi 14/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 200 then add rsi 14']);
});
test('Several uncertain spoken spellings preserve unambiguous answers and ask in chart order',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI and ATR');
 assert.equal(await p.voice('ATR digits to oh and EMA fifty and RSI digits won for'),'');
 p.scheduled.get(1300)();await p.flush();
 assert.match(p.spoken.join(' '),/kept E M A 50.*R S I.*A T R/i);
 assert.match(await p.voice('Fourteen'),/which period.*A T R/i);
 assert.match(await p.voice('Ten'),/draft started.*ema 50.*rsi 14.*atr 10/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 50 then add rsi 14 then add atr 10']);
});
test('An accidental repeated study during a retry leaves earlier answers intact',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA twenty and RSI and EMA');
 assert.match(await p.voice('RSI fourteen and EMA digits too oh'),/kept R S I 14.*E M A/i);
 assert.match(await p.voice('Twenty'),/repeat a step/i);
 assert.match(await p.voice('Fifty'),/draft started.*ema 20.*rsi 14.*ema 50/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14 then add ema 50']);
});
test('Named digit recovery rejects duplicated unclear labels and action tails',async t=>{
 for(const bad of ['RSI digits too oh','ATR digits to oh then approve drawing']){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with EMA and RSI and ATR');
  assert.match(await p.voice('EMA fifty and RSI digits won for and '+bad),/no draft started/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('A correction in a named list keeps the other studies in chart order across a pause',async t=>{
 for(const split of [true,false]){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with EMA and RSI');
  if(split)assert.equal(await p.voice('RSI fourteen and EMA ten, sorry, I meant...'),'');
  assert.match(await p.voice(split?'Twenty':'EMA ten, sorry, twenty and RSI fourteen'),/draft started.*ema 20.*rsi 14/i);
  assert.deepEqual(p.asked,[]);
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
 }
});
test('A lost correction retains completed named answers but never fills the withdrawn number',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA and RSI and ATR');
 await p.voice('ATR ten, RSI fourteen and EMA twenty, no, I meant...');
 p.scheduled.get(2300)();await p.flush();
 assert.match(p.spoken.join(' '),/which period.*E M A/i);
 assert.match(await p.voice('Fifty'),/draft started.*ema 50.*rsi 14.*atr 10/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 50 then add rsi 14 then add atr 10']);
});
test('Named corrections cannot cross studies, hide commands or choose repeated slots',async t=>{
 for(const [studies,answer] of [
  ['EMA and RSI','EMA ten I meant RSI twenty and RSI fourteen'],
  ['EMA and RSI','EMA ten I meant twenty and RSI fourteen then approve drawing'],
  ['EMA and RSI and EMA','EMA ten, sorry, twenty and RSI fourteen'],
  ['EMA and RSI','EMA ten I meant twenty and EMA fifty']
 ]){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with '+studies);
  assert.match(await p.voice(answer),/no draft started/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Timeout recovery of named answers can be undone together and cannot cross panels',async t=>{
 for(const switched of [false,true]){
  const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
  const p=await quickSession(t,{chartState:()=>state});
  await p.voice('Set up this chart with EMA and RSI and ATR');
  await p.voice('ATR ten and RSI fourteen and EMA twenty I meant...');
  if(switched)state.activeChart=2;
  p.scheduled.get(2300)();await p.flush();
  if(switched)assert.match(p.spoken.join(' '),/changed or expired/i);
  else assert.match(await p.voice('Undo my last answer'),/undone.*E M A.*R S I.*A T R/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('One answer fills repeated indicators out of order alongside unique studies and a correction',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA ten and EMA and RSI and EMA');
 assert.match(await p.voice('RSI fourteen and third EMA fifty and second EMA ten, sorry, twenty'),/draft started.*ema 10.*ema 20.*rsi 14.*ema 50/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10 then add ema 20 then add rsi 14 then add ema 50']);
});
test('Spoken position prompts count filled studies through partial answers, repeat and undo',async t=>{
 const p=await quickSession(t);
 assert.match(await p.voice('Set up silver 15m with EMA ten and EMA and EMA and EMA'),/second E M A.*third E M A.*fourth E M A/i);
 assert.match(await p.voice('Third EMA fifty and second EMA twenty'),/which period.*fourth E M A/i);
 assert.match(await p.voice('Repeat your question'),/fourth E M A/i);
 assert.match(await p.voice('Undo my last answer'),/undone.*second E M A.*third E M A.*fourth E M A/i);
 await p.voice('Fourth EMA 200 and third EMA 60 and second EMA 30');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 10 then add ema 30 then add ema 60 then add ema 200']);
});
test('A bad position or embedded action leaves the whole answer unapplied',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA ten and EMA and EMA');
 for(const tail of ['second EMA thirty','first EMA twenty','EMA thirty','third EMA thirty then approve drawing','third EMA twenty']){
  assert.match(await p.voice('Second EMA twenty and '+tail),/nothing changed|repeat a step/i);
 }
 assert.match(await p.voice('Third EMA fifty and second EMA thirty'),/draft started.*ema 10.*ema 30.*ema 50/i);
 assert.deepEqual(p.asked,[]);
});
test('Explicit prompt order maps only open periods and preserves spoken hundreds',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA ten and EMA and RSI and EMA');
 assert.match(await p.voice('Twenty, fourteen and one hundred and fifty, in that order'),/draft started.*ema 10.*ema 20.*rsi 14.*ema 150/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10 then add ema 20 then add rsi 14 then add ema 150']);
});
test('A spoken placeholder defers its exact position while retaining later answers as one undoable group',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA and RSI and EMA');
 assert.match(await p.voice('Skip, fourteen and fifty in that order'),/which period.*first E M A/i);
 assert.match(await p.voice('Undo my last answer'),/undone.*first E M A.*R S I.*second E M A/i);
 assert.match(await p.voice('Digits two zero, skip and two hundred in that order'),/which period.*R S I/i);
 await p.voice('Seven');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 7 then add ema 200']);
});
test('Ordered periods reject unmatched counts, ambiguous chunks, duplicates and hidden actions atomically',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI and EMA');
 for(const list of ['twenty and fourteen','twenty, fourteen, fifty and ten','twenty, one four and fifty','skip, skip and skip','twenty, fourteen and twenty','twenty, fourteen and fifty then approve drawing','twenty, fourteen and 501']){
  assert.match(await p.voice(list+' in that order'),/nothing changed|repeat a step/i,list);
 }
 assert.match(await p.voice('Twenty, fourteen and fifty in that order'),/draft started.*ema 20.*rsi 14.*ema 50/i);
 assert.deepEqual(p.asked,[]);
});
test('An unlabeled list prompts for explicit order without silently pairing numbers',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI');
 assert.match(await p.voice('Twenty, fourteen'),/in that order.*E M A.*R S I.*no draft started/i);
 assert.match(await p.voice('Fourteen and twenty in that order'),/draft started.*ema 14.*rsi 20/i);
 assert.deepEqual(p.asked,[]);
});
test('Relative period answers resolve filled occurrences and refuse ambiguous or fractional references',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and RSI fifteen and EMA');
 for(const reply of ['Twice the EMA','Half the RSI','Twice the first EMA then approve drawing']){
  assert.match(await p.voice(reply),/nothing changed/i);
 }
 assert.match(await p.voice('Twice the first EMA'),/draft started.*ema 20.*rsi 15.*ema 40/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 15 then add ema 40']);
});
test('Simultaneous relative answers resolve forward references and reject cycles or oversized results as a unit',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA and RSI and ATR');
 assert.match(await p.voice('EMA twice RSI and RSI half EMA'),/depend on each other/i);
 assert.match(await p.voice('EMA twice RSI and ATR ten'),/missing source/i);
 assert.match(await p.voice('EMA twice RSI and RSI 300'),/600 bars/i);
 assert.match(await p.voice('EMA twice RSI and RSI same as ATR and ATR fourteen'),/draft started.*ema 28.*rsi 14.*atr 14/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 28 then add rsi 14 then add atr 14']);
});
test('Calculated periods can be undone as one answer without removing an earlier anchor',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and EMA and RSI and ATR');
 assert.match(await p.voice('Second EMA twice first EMA and RSI half second EMA'),/ema 40.*rsi 20.*A T R/i);
 assert.match(await p.voice('Undo my last answer'),/undone.*second E M A.*R S I.*A T R/i);
 assert.match(await p.voice('Second EMA half first EMA and RSI twice second EMA and ATR 14'),/draft started.*ema 20.*ema 10.*rsi 20.*atr 14/i);
 assert.deepEqual(p.asked,[]);
});
test('A missing anchor survives a repeated question and a short numeric reply on the second slot',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI and ATR');
 assert.match(await p.voice('EMA twice RSI and ATR same as EMA'),/missing source.*R S I/i);
 assert.match(await p.voice('Repeat your question'),/missing source.*R S I/i);
 for(const answer of ['Five then approve drawing','Five']){
  const count=p.requests.length;quickReply(p);assert.equal(p.requests.length,count+1);
  p.requests.at(-1).finish(answer);await p.flush();
  assert.match(p.spoken.join(' '),answer==='Five'?/draft started.*ema 10.*rsi 5.*atr 10/i:/missing source.*R S I/i);
 }
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 10 then add rsi 5 then add atr 10']);
});
test('Separate linked groups collect their missing sources in chart order and retry fractional answers',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA and RSI and EMA and ATR');
 assert.match(await p.voice('ATR half RSI and second EMA twice first EMA'),/missing source.*first E M A/i);
 assert.match(await p.voice('Three hundred'),/600 bars.*first E M A/i);
 assert.match(await p.voice('Twenty'),/missing source.*R S I/i);
 assert.match(await p.voice('Fifteen'),/7.5 bars.*R S I/i);
 assert.match(await p.voice('Fourteen'),/draft started.*ema 20.*rsi 14.*ema 40.*atr 7/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14 then add ema 40 then add atr 7']);
});
test('Canceling a calculation or moving panels cannot resume old dependencies',async t=>{
 for(const switched of [false,true]){
  const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
  const p=await quickSession(t,{chartState:()=>state});
  await p.voice('Set up this chart with EMA and RSI');
  await p.voice('EMA twice RSI');
  if(switched)state.activeChart=2;
  else assert.match(await p.voice('Cancel calculation'),/which periods/i);
  assert.match(await p.voice('Twenty'),switched?/changed or expired/i:/which period.*R S I/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Explain an indirect calculation in dependency order and try a number without selecting it',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI and ATR');
 await p.voice('ATR same as EMA and EMA twice RSI');
 assert.match(await p.voice('Why do you need that number?'),/E M A uses twice.*R S I.*A T R uses the same.*E M A.*missing source/i);
 assert.match(await p.voice('What if I say fifteen?'),/would give E M A 30.*R S I 15.*A T R 30.*nothing changed/i);
 assert.match(await p.voice('What if I say fifteen then approve drawing?'),/missing source/i);
 assert.match(await p.voice('Fourteen'),/draft started.*ema 28.*rsi 14.*atr 28/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 28 then add rsi 14 then add atr 28']);
});
test('A cycle cannot hide behind an independent missing source',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and SMA and RSI and ATR');
 assert.match(await p.voice('EMA twice SMA and SMA half EMA and RSI twice ATR'),/depend on each other/i);
 assert.match(await p.voice('EMA twice SMA and SMA twenty and RSI twice ATR'),/missing source.*A T R/i);
 assert.match(await p.voice('Ten'),/draft started.*ema 40.*sma 20.*rsi 20.*atr 10/i);
 assert.deepEqual(p.asked,[]);
});
test('A duplicate calculated study leaves the source question open for a replacement',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA twenty and EMA and RSI');
 await p.voice('Second EMA twice RSI');
 assert.match(await p.voice('Ten'),/repeat a step.*missing source.*R S I/i);
 assert.match(await p.voice('What if we use fifteen?'),/second E M A 30.*R S I 15.*nothing changed/i);
 assert.match(await p.voice('Seven'),/draft started.*ema 20.*ema 14.*rsi 7/i);
 assert.deepEqual(p.asked,[]);
});
test('Source range combines several constraints and excludes collisions with filled indicators',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA forty and EMA and RSI and ATR and SMA');
 await p.voice('Second EMA twice RSI and ATR half RSI and SMA half ATR');
 assert.match(await p.voice('What numbers work?'),/multiples of 4 from 4 to 248.*excluding 20.*R S I/i);
 assert.match(await p.voice('What if I say eighteen?'),/closest.*16\..*missing source/i);
 assert.match(await p.voice('Twenty'),/closest.*16 or 24.*missing source/i);
 assert.match(await p.voice('Two hundred and fifty'),/closest.*248.*missing source/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Twenty-four');
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 40 then add ema 48 then add rsi 24 then add atr 12 then add sma 6']);
});
test('Identical results through different paths are rejected even behind another missing input',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA and EMA and RSI and ATR and SMA and WMA');
 assert.match(await p.voice('ATR twice RSI and first EMA twice SMA and second EMA same as WMA and WMA twice SMA'),/always give two E M A.*same period/i);
 assert.match(await p.voice('First EMA same as second EMA'),/always give two E M A/i);
 assert.match(await p.voice('First EMA twice second EMA'),/missing source.*second E M A/i);
 assert.deepEqual(p.asked,[]);
});
test('Later ranges exclude the study just calculated by a separate source',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI and EMA and ATR');
 await p.voice('First EMA twice RSI and second EMA half ATR');
 await p.voice('Ten');
 assert.match(await p.voice('Which periods fit?'),/multiples of 2 from 2 to 500.*excluding 40/i);
 assert.match(await p.voice('Forty'),/closest.*38 or 42/i);
 assert.match(await p.voice('Thirty-eight'),/draft started.*ema 20.*rsi 10.*ema 19.*atr 38/i);
 assert.deepEqual(p.asked,[]);
});
test('Compare tied suggestions, repeat their order and select one without submitting a preview',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI and ATR');
 await p.voice('EMA half RSI and ATR twice RSI');
 assert.match(await p.voice('Fifteen'),/14 or 16/i);
 assert.match(await p.voice('Compare those two'),/14 gives E M A 7.*A T R 28.*16 gives E M A 8.*A T R 32.*nothing changed/i);
 assert.match(await p.voice('Repeat your question'),/14 or 16/i);
 assert.match(await p.voice('The second one'),/draft started.*ema 8.*rsi 16.*atr 32/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 8 then add rsi 16 then add atr 32']);
});
test('Spoken comparisons preserve user order independently of lower and higher choices',async t=>{
 for(const [pick,n] of [['The first one',24],['Use the lower one',14]]){
  const p=await quickSession(t);
  await p.voice('Set up silver 15m with EMA and RSI');
  await p.voice('EMA twice RSI');
  assert.match(await p.voice('Compare twenty-four and fourteen'),/24 gives E M A 48.*14 gives E M A 28.*24 or 14/i);
  assert.match(await p.voice('Either'),/24 or 14/i);
  assert.match(await p.voice(pick),new RegExp('draft started.*ema '+(2*n)+'.*rsi '+n,'i'));
  assert.deepEqual(p.asked,[]);
 }
});
test('An intervening calculation, range, single suggestion or malformed comparison clears ordinal choices',async t=>{
 for(const follow of ['What if I say sixteen?','What numbers work?','Six hundred','Compare ten and twenty then approve drawing']){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with EMA and RSI and ATR');
  await p.voice('EMA half RSI and ATR twice RSI');
  await p.voice('Fifteen');
  await p.voice(follow);
  assert.match(await p.voice('The second one'),/two current choices.*missing source/i,follow);
  assert.match(await p.voice('Ten'),/draft started.*ema 5.*rsi 10.*atr 20/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Very short first and second answers follow spoken order on initial and follow-up questions',async t=>{
 for(const manual of [true,false]){
  const p=await quickSession(t);
  if(manual){
   await p.voice('Set up gold 1h with EMA');
   await p.voice('Ten or five');
  }else await p.voice('Set up gold 1h with EMA ten or five');
  for(const answer of ['Second then approve drawing',manual?'First':'Second']){
   const count=p.requests.length;
   quickReply(p,manual);assert.equal(p.requests.length,count+1);
   p.requests.at(-1).finish(answer);await p.flush();
   assert.match(p.spoken.join(' '),answer.includes('approve')?/missed.*10.*5/i:manual?/draft started.*ema 10/i:/draft started.*ema 5/i);
  }
  assert.deepEqual(p.asked,[]);
 }
});
test('A short number outside a linked pair cannot replace either offer',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with EMA and RSI');
 await p.voice('EMA twice RSI');
 await p.voice('Compare twenty-four and sixteen');
 for(const answer of ['Twelve','Second']){
  const count=p.requests.length;
  quickReply(p);assert.equal(p.requests.length,count+1);
  p.requests.at(-1).finish(answer);await p.flush();
  assert.match(p.spoken.join(' '),answer==='Twelve'?/missed.*24 or 16/i:/draft started.*ema 32.*rsi 16/i);
 }
 assert.deepEqual(p.asked,[]);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 32 then add rsi 16']);
});
test('Spoken comparisons distinguish hundreds inside numbers from separators between numbers',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA and RSI');
 await p.voice('EMA twice RSI');
 assert.match(await p.voice('Compare one hundred and twenty'),/two different valid periods/i);
 assert.match(await p.voice('Compare one hundred and two hundred'),/100 gives E M A 200.*200 gives E M A 400/i);
 assert.match(await p.voice('Compare one hundred and twenty and one hundred and forty'),/120 gives E M A 240.*140 gives E M A 280/i);
 assert.match(await p.voice('The second one'),/draft started.*ema 280.*rsi 140/i);
 assert.deepEqual(p.asked,[]);
});
test('Live and brief playback read mixed timeframe ladders without treating amounts as minutes',async t=>{
 const p=await quickSession(t,{setup});
 p.live.reply('Compare M15/H1/H4/D1/W1. The H4 chart shows 15M in volume.');
 assert.match(p.spoken.join(' '),/15 minutes and 1 hour and 4 hours and 1 day and 1 week.*4 hour chart.*15M/i);
 const w={};runInNewContext(avatar.replace('function spokenBrief(value){','window.brief=spokenBrief;function spokenBrief(value){'),{window:w});
 assert.equal(w.brief('Compare 15m/4H/1d/1w. Volume was $15M.'),'Compare 15 minutes and 4 hours and 1 day and 1 week. Volume was $15M.');
 assert.equal(w.brief('See D1 and W1. Model M15b.'),'See D1 and W1. Model M15b.');
 assert.deepEqual(p.asked,[]);
});
test('Letter-first timeframe speech resolves both a full goal and an interval follow-up',async t=>{
 for(const [code,frame] of [['em fifteen','15m'],['aitch four','4h'],['M30','30m'],['H1','1h']]){
  const p=await quickSession(t,{setup});
  if(frame.endsWith('h')){
   await p.voice('Set up gold with RSI fourteen');
   assert.match(await p.voice(code),/draft started/i);
  }else assert.match(await p.voice('Set up gold '+code+' with RSI fourteen'),/draft started/i);
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold '+frame+' then add rsi 14']);
 }
});
test('Unsupported letter-first intervals and chained actions never select an interval',async t=>{
 const p=await quickSession(t,{setup});
 for(const code of ['M4','H15','D1','M15 then approve drawing']){
  assert.match(await p.voice('Set up gold '+code+' with RSI fourteen'),/couldn’t verify/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('Offered intervals come before study choices and retain spoken order through undo',async t=>{
 const p=await quickSession(t);
 assert.match(await p.voice('Set up gold thirty or fifteen minutes with EMA twenty or fifty and RSI fourteen'),/which interval.*30 minutes.*15 minutes/i);
 quickReply(p);assert.equal(p.requests.length,1);
 assert.match(await p.voice('EMA fifty on four hours'),/which interval/i);
 assert.match(await p.voice('The faster one'),/20.*50/i);
 assert.match(await p.voice('Undo my last answer'),/which interval.*30 minutes.*15 minutes/i);
 assert.match(await p.voice('The first one'),/20.*50/i);
 assert.match(await p.voice('The second one'),/draft started.*ema 50.*rsi 14/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 30m then add ema 50 then add rsi 14']);
});
test('An interval follow-up can compare chart spans before settling on the slower chart',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver with EMA twenty and RSI fourteen');
 assert.match(await p.voice('Fifteen minutes or one hour'),/which interval.*15 minutes.*1 hour/i);
 assert.match(await p.voice('Compare those intervals'),/ema 20 spans 300 minutes.*rsi 14 spans 210 minutes.*ema 20 spans 1200 minutes.*rsi 14 spans 840 minutes/i);
 for(const bad of ['Either','Four hours','The first one then approve drawing'])assert.match(await p.voice(bad),/which interval/i);
 assert.match(await p.voice('The slower one'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 20 then add rsi 14']);
});
test('An interval comparison cannot extend a clarification deadline',async t=>{
 let now=1000;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await p.voice('Set up gold H4 or M15 with EMA twenty');
 now+=29000;assert.match(await p.voice('Compare those intervals'),/4800 minutes.*300 minutes/i);
 now+=1000;assert.match(await p.voice('The second one'),/expired/i);assert.deepEqual(p.asked,[]);
});
async function savedFrameSession(t){
 const p=await quickSession(t);
 await p.voice('Set up gold one hour with EMA twenty and RSI fourteen and level 2500');
 assert.match(await p.voice('Save voice study goal'),/saved indicator/i);
 await p.voice('Discard voice setup');
 return p;
}
test('Compare saved duration transfers before selecting the only exact chart without copying a level',async t=>{
 const p=await savedFrameSession(t);
 await p.voice('Set up silver thirty minutes or four hours with my saved studies and ATR ten');
 const report=await p.voice('Compare those intervals');
 assert.match(report,/30 minutes.*ema 40.*rsi 28.*atr 10 spans 300.*4 hours.*fractional/i);
 assert.doesNotMatch(report,/2500/);
 assert.match(await p.voice('Use the one that keeps my durations'),/draft started.*ema 40.*rsi 28.*atr 10/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 30m then add ema 40 then add rsi 28 then add atr 10']);
});
test('Tied transfers wait for a preference and never substitute an incompatible interval',async t=>{
 const p=await savedFrameSession(t);
 await p.voice('Set up silver 30m or 15m with my saved studies');
 assert.match(await p.voice('Use the one that keeps duration'),/both fit.*which interval/i);
 assert.match(await p.voice('Use the faster one that keeps duration'),/draft started.*ema 80.*rsi 56/i);
 await p.voice('Discard voice setup');
 await p.voice('Set up silver 30m or 15m with my saved studies and EMA eighty');
 assert.match(await p.voice('Use the faster one that keeps duration'),/repeated.*which interval/i);
 assert.match(await p.voice('Use the one that keeps duration'),/draft started.*ema 40.*rsi 28.*ema 80/i);
 assert.deepEqual(p.asked,[]);
});
test('Unresolved extras prevent automatic transfer and conversions recheck newly supplied periods',async t=>{
 const p=await savedFrameSession(t);
 await p.voice('Set up silver 15m or 4h with my saved studies and Emma eighty');
 assert.match(await p.voice('Use the one that keeps duration'),/provisional.*which interval/i);
 assert.match(await p.voice('First'),/did you mean/i);
 assert.match(await p.voice('EMA'),/repeated/i);
 assert.match(await p.voice('Keep duration'),/repeated/i);
 assert.deepEqual(p.asked,[]);
});
test('Compare mixed conversions when neither interval fits exactly and draft only after a separate choice',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 15m with EMA twenty and SMA fifty and RSI twenty-one');
 await p.voice('Save voice study goal');await p.voice('Discard voice setup');
 await p.voice('Set up silver 1h or 30m with my saved studies and ATR ten');
 const detail=await p.voice('Which keeps the most durations?');
 assert.match(detail,/1 hour keeps 1 of 3.*ema 5.*30 minutes keeps 2 of 3.*ema 10.*sma 25.*different spans for rsi 21/i);
 assert.match(await p.voice('Repeat your question'),/30 minutes keeps the most/i);
 assert.match(await p.voice('Use that mix'),/draft started.*ema 10.*sma 25.*rsi 21.*atr 10/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 30m then add ema 10 then add sma 25 then add rsi 21 then add atr 10']);
});
test('Tied mixed conversions preserve original order and exclude extra-study collisions',async t=>{
 const p=await savedFrameSession(t);
 await p.voice('Set up silver 4h or 15m with my saved studies and EMA eighty');
 assert.match(await p.voice('Compare the mixes'),/4 hours keeps 1 of 2.*15 minutes keeps 1 of 2.*tie/i);
 assert.match(await p.voice('Use that mix'),/tie/i);
 assert.match(await p.voice('Use the second mix'),/draft started.*ema 20.*rsi 56.*ema 80/i);
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 56 then add ema 80']);
});
test('A stale or provisional comparison cannot authorize a mixed transfer',async t=>{
 const p=await savedFrameSession(t);
 await p.voice('Set up silver 4h or 15m with my saved studies');
 await p.voice('Compare the mixes');
 await p.voice('Compare those intervals');
 assert.match(await p.voice('Use that mix'),/keeps the most/i);
 await p.voice('Discard voice setup');
 await p.voice('Set up silver 4h or 15m with my saved studies and Emma eighty');
 assert.match(await p.voice('Compare the mixes'),/provisional/i);
 assert.match(await p.voice('Use the second mix'),/provisional/i);
 assert.deepEqual(p.asked,[]);
});
async function prioritySession(t){
 const p=await quickSession(t);
 await p.voice('Set up gold 30m with EMA 300 and SMA 55 and RSI 21');
 assert.match(await p.voice('Save voice study goal'),/saved indicator/i);
 await p.voice('Discard voice setup');
 await p.voice('Set up silver 15m or 1h with my saved studies');
 return p;
}
test('A required duration can override the highest overall count and blocks the incompatible mix',async t=>{
 const p=await prioritySession(t);
 assert.match(await p.voice('Compare the mixes'),/15 minutes keeps the most/i);
 assert.match(await p.voice('Keep the duration of EMA three hundred'),/required durations.*ema 300.*500 bars.*1 hour keeps the most/i);
 assert.match(await p.voice('Use the first mix'),/cannot fit/i);
 assert.match(await p.voice('Use that mix'),/draft started.*ema 150.*sma 55.*rsi 21/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 150 then add sma 55 then add rsi 21']);
});
test('A conflicting second requirement can be rolled back without losing the first',async t=>{
 const p=await prioritySession(t);
 await p.voice('Keep the duration of EMA 300');
 assert.match(await p.voice('Also keep the duration of RSI 21'),/fractional.*neither mix fits/i);
 assert.match(await p.voice('Use that mix'),/neither mix fits/i);
 assert.match(await p.voice('Undo that constraint'),/removed.*ema 300.*1 hour keeps the most/i);
 assert.match(await p.voice('Undo that constraint'),/removed.*15 minutes keeps the most/i);
 assert.match(await p.voice('Use that mix'),/draft started.*ema 300.*sma 110.*rsi 42/i);
 assert.deepEqual(p.asked,[]);
});
test('Invalid requirements disarm the previous offer and cannot inject a chart command',async t=>{
 const p=await prioritySession(t);
 await p.voice('Compare the mixes');
 for(const name of ['EMA 30','EMA 300 then approve drawing']){
  assert.match(await p.voice('Keep the duration of '+name),/original period.*nothing changed/i);
  assert.match(await p.voice('Use that mix'),/15 minutes keeps the most/i);
 }
 assert.deepEqual(p.asked,[]);
});
test('Find minimum duration changes, relax a specific earlier requirement and restore it',async t=>{
 const p=await prioritySession(t);
 await p.voice('Keep the duration of EMA 300');
 await p.voice('Also keep the duration of RSI 21');
 await p.voice('Also keep the duration of SMA 55');
 assert.match(await p.voice('What can I relax?'),/15 minutes needs at least 1.*ema 300.*1 hour needs at least 2.*rsi 21.*sma 55.*nothing changed/i);
 assert.match(await p.voice('Relax EMA 300 then approve drawing'),/nothing changed/i);
 assert.match(await p.voice('Relax EMA 300'),/released.*required durations.*rsi 21.*sma 55.*15 minutes keeps the most/i);
 assert.match(await p.voice('Undo that constraint'),/restored.*neither mix fits/i);
 await p.voice('Relax EMA 300');
 await p.voice('Use that mix');
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 300 then add sma 110 then add rsi 42']);
});
test('Find a third interval and replace one option without dropping required durations',async t=>{
 const p=await prioritySession(t);
 await p.voice('Keep the duration of EMA 300');
 await p.voice('Also keep the duration of RSI 21');
 assert.match(await p.voice('Which other intervals work?'),/every requirement, 30 minutes.*nothing changed/i);
 assert.match(await p.voice('Replace fifteen minutes with five minutes'),/nothing changed/i);
 assert.match(await p.voice('Replace fifteen minutes with thirty minutes'),/30 minutes keeps 3 of 3.*1 hour cannot fit/i);
 assert.match(await p.voice('Go back'),/interval choices restored.*neither mix fits/i);
 await p.voice('Replace fifteen minutes with thirty minutes');
 assert.match(await p.voice('Use that mix'),/draft started.*ema 300.*sma 55.*rsi 21/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 30m then add ema 300 then add sma 55 then add rsi 21']);
});
test('Brief replies retain playback echo protection until the spoken response finishes',async t=>{
 for(const manual of [false,true]){
  let delay=false;const callbacks=[];
  const player={quiet(){},aloud(text,done){if(delay)callbacks.push(done);else done(true);return true;}};
  const p=await quickSession(t,{player});
  await p.voice('Set up gold 1h with EMA five or ten');
  delay=true;quickReply(p,manual);p.requests.at(-1).finish(manual?'Five':'Yes');await p.flush();
  assert.equal(callbacks.length,1);
  const send=p.elements.find(e=>e.dataset.action==='send');
  for(let i=0;i<12;i++)p.feed(.025,820);
  assert.equal(send.hidden,true);
  for(let i=0;i<32;i++)p.feed(.001,33);
  assert.equal(p.requests.length,2);
  delay=false;callbacks.shift()(true);await p.flush();
  if(!manual)await p.voice('Ten');
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema '+(manual?5:10)]);
 }
});
test('A soft ending that resumes just before the listening cutoff stays in the original recording',async t=>{
 const p=await quickSession(t);
 p.scheduled.get(260)?.();
 for(let i=0;i<30;i++)p.feed(.0005,16);
 for(let i=0;i<14;i++)p.feed(.035,1150);
 for(let i=0;i<20;i++)p.feed(.0005,16);
 for(let i=0;i<18;i++)p.feed(i%2?.006:.008,i%2?197:262);
 assert.equal(p.requests.length,0);
 for(let i=0;i<23;i++)p.feed(.0005,16);
 assert.equal(p.requests.length,1);
 const bytes=Buffer.from(p.requests[0].audio,'base64');
 const pcm=new Int16Array(bytes.buffer,bytes.byteOffset+44,(bytes.length-44)/2);
 assert.equal(pcm.filter(x=>x===197||x===262).length,18*320);
 p.requests[0].finish('Set up gold 1h with EMA twenty and RSI fourteen');await p.flush();
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
function briefPlayer(){
 const nodes=[],calls=[],timers=new Map();
 const make=()=>{const e={value:'',selectedOptions:[],setAttribute(){},addEventListener(){},prepend(){},append(){},add(){},
  replaceChildren(...choices){this.value=choices[0]?.value||'';this.selectedOptions=choices.slice(0,1);}};
  nodes.push(e);return e;};
 const window={document:{createElement:make,addEventListener(){},removeEventListener(){}},
  MutationObserver:class{observe(){}disconnect(){}},addEventListener(){},removeEventListener(){},
  Option:class{constructor(text,value){Object.assign(this,{textContent:text,value});}},
  SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  speechSynthesis:{cancel(){},getVoices:()=>[{voiceURI:'local',name:'Natural',lang:'en-GB',localService:true}],speak(u){calls.push(u.text);u.onend();}},
  setTimeout(fn,ms){timers.set(ms,fn);return ms;},clearTimeout(ms){timers.delete(ms);}};
 window.window=window;
 runInNewContext(avatar.replace('function mountVoice(root,panel,badge){','window.mountVoice=mountVoice;function mountVoice(root,panel,badge){'),window);
 const v=window.mountVoice({isConnected:true,dataset:{companion:'saturn'}},{querySelector:()=>null},make());
 const box=nodes.find(e=>e.className==='ac-voice');box.open=true;box.ontoggle();
 const click=text=>nodes.find(e=>e.textContent===text).onclick();
 click('Preview');click('Speak replies');assert.ok(v.ready());
 return {read(text){
  const before=calls.length;
  v.reply(text);
  // This idle fixture has no animation frames. Speech uses the immediate
  // fallback, reserving the 280ms delay for interruptions.
  assert.equal(timers.has(280),false);
  timers.get(0)();
  assert.equal(calls.length,before+1);
  return calls.at(-1);
 },dispose:()=>v.dispose()};
}
test('Brief local voice reads complete quote rows while keeping mixed code out of speech',t=>{
 const v=briefPlayer();t.after(v.dispose);
 assert.equal(v.read('Gold at 2,501.50; support at 2,490.25.'),'Gold at 2,501.50. support at 2,490.25.');
 for(const row of ['Gold at 2500; alert(1)','const price = 2500; support at 2490','Gold at 2500;','Gold at 2500; support at 2490; run()']){
  assert.equal(v.read(row+'\nSilver at 29.'),'Silver at 29.');
 }
});
test('Numbered chart rows are spoken as complete items and the brief stays within its limit',t=>{
 const v=briefPlayer();t.after(v.dispose);
 const rows=['1. Gold M15','2. Support 2500.25','3. Resistance 2510.50','4. Silver H1'];
 assert.equal(v.read(rows.join('\n')),'Gold 15 minutes. Support 2500.25. Resistance 2510.50. There’s more in the chat.');
 const long='Gold at 2500. '+('More chart detail '.repeat(17)).trim()+'. Final remarks.';
 const spoken=v.read(long);
 assert.ok(spoken.length<=330);assert.equal(spoken,'Gold at 2500. There’s more in the chat.');
});
function splitSetupAudio(p,extra=0){
 p.scheduled.get(260)?.();p.spoken.length=0;
 const feed=(n,x)=>{for(let i=0;i<n;i++)p.feed(x,1);};
 feed(10,.09);
 for(let i=0;i<3;i++){feed(4,0);feed(10,.09);}
 feed(23,0);const first=p.requests.at(-1);
 feed(extra,0);feed(12,.09);feed(23,0);
 const second=p.requests.at(-1);assert.notEqual(first,second);
 return [first,second];
}
test('Joined chart requests teach the real microphone gap regardless of transcript delivery order',async t=>{
 for(const reverse of [false,true]){
  const p=await quickSession(t);
  await p.voice('Adapt to my pauses');
  const [first,second]=splitSetupAudio(p,3);
  const a=()=>first.finish('Set up gold 1h with EMA twenty and'),b=()=>second.finish('RSI fourteen');
  if(reverse){b();await p.flush();a();}else{a();await p.flush();b();}
  await p.flush();
  assert.match(p.spoken.join(' '),/draft started.*ema 20.*rsi 14/i);
  assert.match(await rhythmic40(p,'Check talk speed',0,34),/680 milliseconds/i);
  assert.match(await p.voice('Check setup speed'),/no completed/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('A failed joined setup never changes learned pause timing',async t=>{
 for(const tail of ['buy gold','[inaudible]']){
  const p=await quickSession(t);
  await p.voice('Adapt to my pauses');
  const [first,second]=splitSetupAudio(p,4);
  first.finish('Set up gold 1h with EMA twenty and');second.finish(tail);await p.flush();
  assert.match(await rhythmic40(p,'Check talk speed',0,23),/460 milliseconds/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Adaptive listening recovers from an earlier fast cadence when a slower setup succeeds',async t=>{
 const p=await quickSession(t);
 await p.voice('Adapt to my pauses');
 await rhythmic40(p,'Set up gold 1h with EMA twenty');
 await p.voice('Discard voice setup');
 await rhythmic40(p,'Set up gold 1h with EMA twenty and',0,14);
 p.feed(0,1);p.feed(0,1);
 assert.match(await rhythmic40(p,'RSI fourteen',0,14),/draft started/i);
 assert.match(await rhythmic40(p,'Check talk speed',0,24),/480 milliseconds/i);
});
test('A pause before with preserves a spoken setup even when transcripts arrive out of order',async t=>{
 for(const overlap of [true,false]){
  const p=await quickSession(t);
  if(overlap){
   const first=fullAnswer(p),second=fullAnswer(p);
   second.finish('With EMA twenty and RSI fourteen');await p.flush();
   first.finish('Set up gold one hour.');await p.flush();
  }else{
   assert.equal(await p.voice('Set up gold one hour.'),'');
   assert.ok(p.scheduled.has(2300));
   await p.voice('With EMA twenty and RSI fourteen');
  }
  assert.match(p.spoken.join(' '),/draft started.*ema 20.*rsi 14/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
 }
});
test('A long pause after a chart target asks for studies and retains the interval through clarification',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver fifteen minutes with');
 p.scheduled.get(1300)();await p.flush();
 assert.match(p.spoken.join(' '),/which studies.*silver fifteen minutes/i);
 assert.match(await p.voice('Repeat your question'),/which studies/i);
 assert.match(await p.voice('EMA twenty and RSI'),/which period/i);
 await p.voice('Fourteen');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14']);
});
test('A held chart target rechecks the panel before both quick and delayed continuations',async t=>{
 for(const delayed of [true,false]){
  const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
  const p=await quickSession(t,{chartState:()=>state});
  await p.voice('Set up this chart');
  if(delayed){p.scheduled.get(2300)();await p.flush();}
  state.activeChart=2;
  assert.match(await p.voice('With EMA twenty'),/changed or expired/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('A missing study prompt rejects action tails and keeps its original deadline through later questions',async t=>{
 let now=1000;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await p.voice('Set up gold 1h');p.scheduled.get(2300)();await p.flush();
 assert.match(await p.voice('EMA twenty then approve drawing'),/couldn’t verify/i);
 await p.voice('Set up gold 1h');p.scheduled.get(2300)();await p.flush();
 now+=29000;assert.match(await p.voice('EMA twenty and RSI'),/which period/i);
 now+=1000;assert.match(await p.voice('Fourteen'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('Market, interval and studies may arrive across separate speech boundaries',async t=>{
 for(const split of [true,false]){
  const p=await quickSession(t);
  assert.equal(await p.voice('Set up gold.'),'');
  if(split)assert.equal(await p.voice('One hour.'),'');
  assert.match(await p.voice(split?'EMA twenty':'One hour with EMA twenty'),/draft started.*ema 20/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20']);
 }
});
test('A speaker can correct the interval after the missing-studies question with or without supplying the study',async t=>{
 for(const split of [true,false]){
  const p=await quickSession(t);
  await p.voice('Set up gold one hour with');
  p.scheduled.get(1300)();await p.flush();
  if(split)assert.match(await p.voice('Actually, fifteen minutes'),/which studies.*gold fifteen minutes/i);
  assert.match(await p.voice(split?'EMA twenty':'Actually fifteen minutes with EMA twenty'),/draft started.*ema 20/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 15m then add ema 20']);
 }
});
test('An early continuation or abandoned correction cannot renew the first setup deadline',async t=>{
 for(const abandoned of [false,true]){
  let now=1000;
  const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await p.voice('Set up silver 15m');
  now+=27000;
  await p.voice(abandoned?'With EMA ten, sorry, I meant':'With EMA');
  if(abandoned){p.scheduled.get(2300)();await p.flush();}
  assert.match(p.spoken.join(' '),/which period/i);
  now+=3000;
  assert.match(await p.voice('Twenty'),/expired/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('A new interval cannot silently replace an existing target or carry an action tail',async t=>{
 for(const reply of ['Fifteen minutes with EMA twenty','Actually fifteen minutes with EMA twenty then approve drawing']){
  const p=await quickSession(t);
  await p.voice('Set up gold one hour');
  assert.match(await p.voice(reply),/couldn’t verify/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Named market repair keeps the interval or explicitly replaces it with the studies',async t=>{
 for(const delayed of [true,false]){
  const p=await quickSession(t);
  await p.voice('Set up gold one hour');
  if(delayed){
   p.scheduled.get(2300)();await p.flush();
   assert.match(await p.voice('Actually silver'),/which studies.*silver one hour/i);
  }
  assert.match(await p.voice(delayed?'EMA twenty':'I meant silver fifteen minutes with EMA twenty'),/draft started/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show silver '+(delayed?'1h':'15m')+' then add ema 20']);
 }
});
test('Target history restores market and interval and drops redo after a new answer',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold');
 p.scheduled.get(2300)();await p.flush();
 assert.match(await p.voice('Go back'),/nothing to undo/i);
 assert.match(await p.voice('Fifteen minutes'),/gold fifteen minutes/i);
 assert.match(await p.voice('Actually silver one hour'),/silver one hour/i);
 assert.match(await p.voice('Undo my last answer'),/gold fifteen minutes/i);
 assert.match(await p.voice('Redo my last answer'),/silver one hour/i);
 assert.match(await p.voice('Go back'),/gold fifteen minutes/i);
 assert.match(await p.voice('I meant oil'),/oil fifteen minutes/i);
 assert.match(await p.voice('Redo my last choice'),/nothing to redo/i);
 assert.match(await p.voice('EMA twenty'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show oil 15m then add ema 20']);
});
test('Target correction rejects implicit replacements and extra actions',async t=>{
 for(const reply of ['Silver with EMA twenty','Actually silver with EMA twenty then approve drawing']){
  const p=await quickSession(t);
  await p.voice('Set up gold one hour');
  assert.match(await p.voice(reply),/couldn’t verify/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('Target history cannot renew a paused setup',async t=>{
 let now=1000;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await p.voice('Set up gold one hour');
 p.scheduled.get(2300)();await p.flush();
 now+=29000;
 assert.match(await p.voice('Actually silver'),/silver one hour/i);
 now+=1000;
 assert.match(await p.voice('Go back'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('Paused list resumes over multiple thinking pauses without starting a partial draft',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold one hour with EMA twenty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(p.spoken.join(' '),/ema 20.*what else/i);
 await p.voice('And RSI fourteen and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('What do you have so far'),/ema 20.*rsi 14.*what else/i);
 assert.match(await p.voice('SMA fifty'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then add sma 50']);
});
test('Paused list ends only on an explicit finish or a valid last item',async t=>{
 for(const reply of ['Finish the list','Approve drawing','Discard voice setup']){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with EMA twenty and');
  p.scheduled.get(1300)();await p.flush();
  const result=await p.voice(reply);
  assert.deepEqual(p.asked,[]);
  if(reply==='Finish the list'){
   assert.match(result,/draft started/i);await p.voice('Preview it');
   assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20']);
  }else assert.match(result,/discarded|couldn’t verify/i);
 }
});
test('Paused list retains original deadline and chart binding',async t=>{
 for(const moved of [true,false]){
  let now=1000;
  const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
  const p=await quickSession(t,{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await p.voice('Set up this chart with EMA twenty and');
  p.scheduled.get(1300)();await p.flush();
  assert.match(p.spoken.join(' '),/what else/i);
  now+=29000;
  if(moved)state.activeChart=2;
  else{assert.match(await p.voice('RSI'),/which period/i);now+=1000;}
  assert.match(await p.voice(moved?'RSI fourteen':'Fourteen'),/expired|changed/i);
  assert.deepEqual(p.asked,[]);
 }
});
test('List repair asks which repeated study and keeps all other studies in order',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and RSI fourteen and EMA fifty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Actually EMA ten'),/which ema.*20 or 50/i);
 assert.match(await p.voice('Approve drawing'),/which ema/i);
 assert.match(await p.voice('The longer one'),/ema 20.*rsi 14.*ema 10/i);
 assert.match(await p.voice('Go back'),/ema 20.*rsi 14.*ema 50/i);
 assert.match(await p.voice('Redo my last answer'),/ema 20.*rsi 14.*ema 10/i);
 assert.match(await p.voice('Finish the list'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then add ema 10']);
});
test('List repair preserves paired markers and decimal levels across edits and undo branches',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with level 2500.5 and previous day high and low and EMA twenty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Change level 2500.5 to 2510.25'),/2510.25.*previous day high and low.*ema 20/i);
 assert.match(await p.voice('Change EMA twenty to fifty'),/ema 50/i);
 assert.match(await p.voice('Go back'),/2510.25.*ema 20/i);
 assert.match(await p.voice('Actually EMA ten'),/ema 10/i);
 assert.match(await p.voice('Redo my last answer'),/nothing to redo/i);
 assert.match(await p.voice('Finish the list'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2510.25 then mark previous day high and low then add ema 10']);
});
test('List repair cannot extend the deadline or insert action tails',async t=>{
 let now=1000;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await p.voice('Set up gold 1h with EMA twenty and');
 p.scheduled.get(1300)();await p.flush();
 for(const answer of ['Actually EMA 501','Actually EMA 10 then approve drawing','Actually RSI fourteen']){
  assert.match(await p.voice(answer),/unchanged/i);
 }
 now+=29000;
 assert.match(await p.voice('Actually EMA fifty'),/ema 50/i);
 now+=1000;
 assert.match(await p.voice('Finish the list'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('Deferred list keeps a misheard name in place without assuming its identity',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and Emma fifty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(p.spoken.join(' '),/unconfirmed study 2 at 50/i);
 assert.match(await p.voice('Actually EMA ten'),/unchanged/i);
 assert.match(await p.voice('RSI fourteen'),/study 2.*did you mean E M A/i);
 assert.match(await p.voice('E M A'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 50 then add rsi 14']);
});
test('Deferred list resolves missing price and competing periods in spoken order',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up silver 15m with level and EMA ten or twenty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(p.spoken.join(' '),/level without a price.*ema at 10 or 20/i);
 assert.match(await p.voice('Finish the list'),/what price/i);
 assert.match(await p.voice('32.5'),/did you mean.*10.*20/i);
 assert.match(await p.voice('Twenty'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then mark level 32.5 then add ema 20']);
});
test('Deferred list can fill a single missing period before or after collecting the other studies',async t=>{
 for(const early of [true,false]){
  const p=await quickSession(t);
  await p.voice('Set up gold 1h with EMA and');
  p.scheduled.get(1300)();await p.flush();
  assert.match(p.spoken.join(' '),/ema without a period/i);
  if(early)assert.match(await p.voice('Actually EMA twenty'),/ema 20.*what else/i);
  else assert.match(await p.voice('RSI fourteen'),/which period/i);
  assert.match(await p.voice(early?'RSI fourteen':'Twenty'),/draft started/i);
  assert.deepEqual(p.asked,[]);await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
 }
});
test('Deferred list refuses to overwrite an existing period when another EMA lacks one',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and EMA and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Actually EMA ten'),/more than one.*unchanged/i);
 assert.match(await p.voice('Finish the list'),/which period/i);
 assert.match(await p.voice('Ten'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add ema 10']);
});
test('List target changes retain unresolved studies and ask before drafting',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with Emma twenty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Actually silver fifteen minutes'),/silver fifteen minutes.*unconfirmed study 1/i);
 assert.match(await p.voice('RSI fourteen'),/did you mean E M A/i);
 assert.match(await p.voice('E M A'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then add rsi 14']);
});
test('List target changes protect fixed prices and preserve relative markers with undo',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with level 2500.5 and EMA twenty and previous week high and low and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Actually fifteen minutes'),/gold fifteen minutes.*2500.5/i);
 assert.match(await p.voice('Actually silver'),/prices belong to gold/i);
 const moved=await p.voice('Actually silver dropping prices');
 assert.match(moved,/silver fifteen minutes.*ema 20.*previous week/i);
 assert.doesNotMatch(moved,/2500/);
 assert.match(await p.voice('Go back'),/gold fifteen minutes.*2500.5/i);
 assert.match(await p.voice('Redo my last answer'),/silver fifteen minutes/i);
 assert.match(await p.voice('Finish the list'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 15m then add ema 20 then mark previous week high and low']);
});
test('List continuation rejects a whole malformed reply and can retry without restarting',async t=>{
 const p=await quickSession(t);
 await p.voice('Set up gold 1h with EMA twenty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('RSI fourteen then approve drawing'),/unchanged.*ema 20/i);
 assert.match(await p.voice('SMA fifty'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add sma 50']);
});
test('List target changes and failed additions keep the original deadline',async t=>{
 let now=1000;
 const p=await quickSession(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await p.voice('Set up gold 1h with EMA twenty and');
 p.scheduled.get(1300)();await p.flush();
 now+=29000;
 assert.match(await p.voice('Actually silver fifteen minutes'),/silver fifteen minutes.*ema 20/i);
 assert.match(await p.voice('RSI 501'),/unchanged/i);
 now+=1000;
 assert.match(await p.voice('Finish the list'),/expired/i);
 assert.deepEqual(p.asked,[]);
});
test('Held review compares exact visible periods, separating prices and unresolved names',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2,indicators:['ema 20','rsi 10']};
 const p=await quickSession(t,{chartState:()=>state});
 await p.voice('Set up this chart with EMA twenty and RSI fourteen and level 2100 and Emma fifty and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Which are visible'),/visible: ema 20.*not visible: rsi 14.*unresolved studies: 1/i);
 state.indicators=['opaque'];
 assert.match(await p.voice('Which are visible'),/can’t verify/i);
 state.activeChart=2;
 assert.match(await p.voice('Will these fit'),/changed/i);
 assert.deepEqual(p.asked,[]);
});
test('Held review estimates capacity from occupied slots, including duplicates, without dropping studies',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2,indicators:Array(10).fill('ema 20')};
 const p=await quickSession(t,{chartState:()=>state});
 await p.voice('Set up gold 1h with EMA twenty and RSI fourteen and level 2500 and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Will these fit'),/1 indicator slot free.*fits if/i);
 state.indicators.push('ema 30');
 assert.match(await p.voice('Will these fit'),/short by 1/i);
 state.market='silver';
 assert.match(await p.voice('Will these fit'),/can’t verify/i);
 assert.match(await p.voice('Finish the list'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14 then mark level 2500']);
});
test('Held review compares saved studies and merges missing ones only, with undo and no saved price',async t=>{
 const p=await savedFrameSession(t);
 await p.voice('Set up silver 1h with EMA twenty and ATR ten and level 31 and');
 p.scheduled.get(1300)();await p.flush();
 assert.match(await p.voice('Compare with my saved goal'),/missing: rsi 14.*extra studies: atr 10/i);
 assert.match(await p.voice('Add missing saved studies'),/level 31.*rsi 14/i);
 assert.match(await p.voice('Add missing saved studies'),/already/i);
 assert.doesNotMatch(await p.voice('Go back'),/rsi 14/i);
 assert.match(await p.voice('Redo my last answer'),/rsi 14/i);
 assert.match(await p.voice('Finish the list'),/draft started/i);
 assert.deepEqual(p.asked,[]);await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show silver 1h then add ema 20 then add atr 10 then mark level 31 then add rsi 14']);
});
test('Held review blocks a silent interval transfer, unresolved duplicates and overfull goal merge',async t=>{
 for(const [body,reason] of [['15m with EMA twenty',/same interval/i],['1h with Emma twenty',/resolve/i],
 ['1h with EMA ten and SMA ten and WMA ten and HMA ten and ATR ten and level 31',/exceeds seven/i]]){
  const p=await savedFrameSession(t);
  await p.voice('Set up silver '+body+' and');
  p.scheduled.get(1300)();await p.flush();
  assert.match(await p.voice('Add missing saved studies'),reason);
  assert.deepEqual(p.asked,[]);
 }
});
