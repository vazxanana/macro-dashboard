import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk29(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks29,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
  MutationObserver:class{observe(){}},addEventListener(){},removeEventListener(){},clearInterval(){},
  setTimeout(fn,ms){scheduled.set(ms,fn);return ms},clearTimeout(ms){scheduled.delete(ms)},btoa,AbortSignal,AbortController,
  fetch:(_,o)=>new Promise(resolve=>requests.push({audio:JSON.parse(o.body).audio,signal:o.signal,finish:(text,status=200,delay)=>resolve({ok:status===200,status,headers:{get:()=>delay},json:async()=>({text})})})),
  AudioContext:class{state='running';audioWorklet={addModule:async()=>{}};async resume(){}async close(){}createGain(){return {gain:{},connect(){}}}createMediaStreamSource(){return {connect(){}}}},
  AudioWorkletNode:class{constructor(){this.port=port={}}connect(n){return n}disconnect(){}}
 };
 options.setup?.(w,track);w.window=w;runInNewContext(readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8'),w);
 const form=el(),v=options.player||{quiet(){},aloud(t,done){spoken.push(t);done(true);return true}};
 const live=w.AureumCompanionLive.mount({chartState:options.chartState,onChart:options.onChart||(()=>true),root:el(),panel:el(),chat:el(),hello:el(),form,face:()=>'',voice:()=>v,alive:options.alive||(()=>true),busy:options.busy||(()=>false),stop:options.stop,status(){},ask:async (q,check)=>{asked.push(q);if(fail)throw Error('private details');live.reply(options.ask?await options.ask(q,check):'Done.')}});
 const flush=()=>new Promise(r=>setImmediate(r));
 const start=async()=>{form.children[0].onclick();await flush();scheduled.get(260)?.();spoken.length=0;};
 const speak=()=>{for(let i=0;i<80;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(320)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(320).fill(x)}})};
}
import {createRequire} from 'node:module';
const Tasks29=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid29(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk29(false,{ask:async (q,check)=>{const steps=Tasks29.plan(q),r=await (check?Tasks29.runVoicePreview(steps,env,check):Tasks29.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
async function charts29(opts={}){
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','RSI 14','ATR 10']};
 const f=await talk29(false,{chartState:()=>state,...opts});
 const sample=async(market,frame,indicators)=>{Object.assign(state,{market,frame,indicators});return f.voice('Sample current chart');};
 await f.voice('Sample current chart');await sample('silver','15m',['EMA 80','RSI 56','SMA 10']);
 return {...f,state,sample};
}
test('Collect trusted distinct observations and reject duplicate votes or arbitrary indicator text',async()=>{
 const f=await charts29();assert.match(await f.sample('gold','1h',[]),/Already stored/);
 const result=await f.sample('oil','1h',['private document']);assert.match(result,/Verify/);assert.doesNotMatch(result,/private/);
 assert.match(await f.voice('Read chart sample 1'),/gold 1 hour.*ema 20.*rsi 14/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Compare a pair using nominal minutes and report direction-specific differences',async()=>{
 const f=await charts29();assert.match(await f.voice('Compare chart samples 2 and 1'),/ema 1200 minutes.*rsi 840 minutes.*First only, sma 150 minutes.*Second only, atr 600 minutes/i);f.live.dispose();
});
test('Intersect all verified charts independently of period and market',async()=>{
 const f=await charts29();await f.sample('oil','4h',['EMA 5','RSI 14']);assert.match(await f.voice('Find shared chart studies'),/all 3 samples, ema 1200 minutes\./i);f.live.dispose();
});
test('Rank strictly supported durations and reject split votes even with duplicate labels',async()=>{
 const f=await charts29();await f.sample('oil','4h',['EMA 5','RSI 14']);await f.sample('gold','5m',['EMA 240','ATR 120','ATR 120']);
 const result=await f.voice('Find majority chart studies');assert.match(result,/ema 1200 minutes in 4 of 4/i);assert.doesNotMatch(result,/rsi|atr/i);f.live.dispose();
});
test('Map common durations onto a different live frame and separate fractional periods',async()=>{
 const f=await charts29();Object.assign(f.state,{market:'oil',frame:'4h',indicators:[]});
 assert.match(await f.voice('Check sample gaps'),/oil 4 hours.*ema 5.*Cannot represent exactly, rsi 840 minutes/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Respect expiry, stable slots and individual removal',async()=>{
 let now=0;const f=await charts29({setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 await f.voice('Forget chart sample 1');assert.match(await f.voice('Read chart sample 2'),/silver/);
 now=120000;assert.match(await f.voice('Read chart sample 2'),/expired/);f.live.dispose();
});
async function transfer29(opts={}){
 const state={market:'gold',frame:'1h',ready:true,indicators:['EMA 20','RSI 14','ATR 10']};
 const f=await grid29(['Discard voice setup','Sample current chart'],{chartState:()=>state,...opts});
 Object.assign(state,{market:'silver',frame:'15m',indicators:['EMA 80','RSI 56','SMA 10']});await f.voice('Sample current chart');
 Object.assign(state,{market:'oil',frame:'30m',indicators:['EMA 40']});return {...f,state};
}
test('Apply only missing common durations after guarded preview',async()=>{
 const f=await transfer29();assert.match(await f.voice('Check shared sample additions'),/rsi 28 backed by 2/i);
 await f.voice('Preview shared sample additions');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.map(s=>s.do),['chart','ind']);assert.equal(f.calls[1].list[0].n,28);f.live.dispose();
});
test('Count majority on independent sources and identify support for each proposed addition',async()=>{
 const f=await transfer29();f.state.indicators=['ATR 20','EMA 40'];await f.voice('Sample current chart');
 Object.assign(f.state,{market:'gold',frame:'5m',indicators:[]});
 assert.match(await f.voice('Check majority sample additions'),/ema 240 backed by 3.*rsi 168 backed by 2.*atr 120 backed by 2/i);
 await f.voice('Preview majority sample additions');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[240,168,120]);f.live.dispose();
});
test('Do not let an old sample of the current target vote on its own update',async()=>{
 const f=await transfer29();f.state.market='gold';f.state.frame='1h';
 assert.match(await f.voice('Preview shared sample additions'),/two other charts/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explain compatible frames rather than silently dropping fractional additions',async()=>{
 const f=await transfer29();f.state.frame='4h';f.state.indicators=[];
 assert.match(await f.voice('Preview shared sample additions'),/rsi 840 minutes.*Compatible intervals.*1 hour.*No partial/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Expire approval on sample removal, elapsed time, new evidence or destination drift',async()=>{
 for(const mode of ['forget','expiry','new','drift']){
  let now=0;const f=await transfer29({setup:w=>{w.Date=class extends Date{static now(){return now}}}});
  await f.voice('Preview shared sample additions');assert.equal(f.asked.length,1);
  if(mode==='forget')await f.voice('Forget chart sample 1');
  if(mode==='expiry')now=120000;
  if(mode==='new'){f.state.market='silver';await f.voice('Sample current chart');f.state.market='oil';}
  if(mode==='drift')f.state.indicators.push('RSI 28');
  await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
 }
});
const diverse29=async()=>{
 const f=await transfer29();Object.assign(f.state,{market:'gold',frame:'15m',indicators:['EMA 80','ATR 40']});
 await f.voice('Sample current chart');Object.assign(f.state,{market:'oil',frame:'30m',indicators:[]});return f;
};
test('Explain which charts match, disagree or lack a family at a destination period',async()=>{
 const f=await diverse29();f.state.market='oil';assert.match(await f.voice('Explain sample support for RSI 28'),/Matching, gold 1 hour, silver 15 minutes.*Family absent, gold 15 minutes.*1 of 2/i);
 assert.match(await f.voice('Explain sample support for ATR 10'),/Other periods, gold 1 hour, gold 15 minutes.*Family absent, silver/i);f.live.dispose();
});
test('Prevent multiple intervals of one market from dominating a market majority',async()=>{
 const f=await diverse29();assert.match(await f.voice('Check majority sample additions'),/atr 20 backed by 2/i);
 const result=await f.voice('Check market majority sample additions');assert.match(result,/2 markets.*ema 40 backed by 2/i);assert.doesNotMatch(result,/atr|rsi/i);
 await f.voice('Preview market majority sample additions');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40]);f.live.dispose();
});
test('Report fragile majorities and tied durations before and after a fourth source',async()=>{
 const f=await diverse29();assert.match(await f.voice('Check sample sensitivity'),/lost.*rsi 840 minutes.*atr 600 minutes/i);
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:[]});await f.voice('Sample current chart');f.state.market='oil';
 assert.match(await f.voice('Check sample sensitivity'),/lost.*none.*gained.*rsi 840 minutes.*atr 600 minutes/i);f.live.dispose();
});
test('Preview only periods that retain a strict majority after any single removal',async()=>{
 const f=await diverse29();await f.voice('Preview stable sample additions');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40]);f.live.dispose();
});
test('Warn which evidence expires first and reject insufficient sources for stability',async()=>{
 let now=0;const f=await transfer29({setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 now=115000;assert.match(await f.voice('Check shared sample additions'),/First expiry in 5 seconds, gold 1 hour, silver 15 minutes/i);
 assert.match(await f.voice('Preview stable sample additions'),/at least three/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Inspect drift and predict changed majority membership without replacing the sample',async()=>{
 const f=await charts29();f.state.indicators=['EMA 80','ATR 40'];
 const msg=await f.voice('Inspect chart sample 2');assert.match(msg,/Added atr 40.*Removed rsi 56, sma 10.*gain majority, atr 600 minutes.*lose majority, rsi 840 minutes/i);
 assert.match(await f.voice('Read chart sample 2'),/rsi 56/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Refresh a verified source in place and propagate changed evidence through approval',async()=>{
 const f=await transfer29();Object.assign(f.state,{market:'silver',frame:'15m',indicators:['EMA 80','ATR 40']});
 await f.voice('Refresh chart sample 2');Object.assign(f.state,{market:'oil',frame:'30m',indicators:['EMA 40']});
 await f.voice('Preview shared sample additions');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>[x.list[0].t,x.list[0].n]),[['atr',20]]);f.live.dispose();
});
test('Verify requested source identity and reject untrusted data on refresh',async()=>{
 const f=await charts29();assert.match(await f.voice('Refresh chart sample 1'),/Return to gold/i);
 f.state.indicators=['private text'];assert.match(await f.voice('Refresh chart sample 2'),/verify/i);
 assert.match(await f.voice('Read chart sample 2'),/rsi 56/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Undo one sample refresh without extending its original validity',async()=>{
 let now=0;const f=await charts29({setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 now=110000;f.state.indicators=[];await f.voice('Refresh chart sample 2');await f.voice('Undo refresh of chart sample 2');
 assert.match(await f.voice('Read chart sample 2'),/rsi 56.*10 seconds/i);now=120000;assert.match(await f.voice('Read chart sample 2'),/expired/);f.live.dispose();
});
test('Do not revive a preview when a temporary source gets removed before approval',async()=>{
 const f=await transfer29();await f.voice('Preview shared sample additions');assert.equal(f.asked.length,1);
 f.state.market='silver';await f.voice('Sample current chart');await f.voice('Forget chart sample 3');f.state.market='oil';
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function evidence29(){
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','RSI 14','SMA 10']};
 const f=await grid29(['Add RSI 12','Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 Object.assign(state,{market:'silver',frame:'15m',indicators:['EMA 80','RSI 56','SMA 40']});await f.voice('Sample current chart');
 Object.assign(state,{market:'oil',frame:'30m',indicators:[]});return {...f,state};
}
test('Separate majority-confirmed requirements from goal-only and sample-only durations',async()=>{
 const f=await evidence29();assert.match(await f.voice('Compare study goal with samples'),/confirms, ema 1200 minutes.*without majority, rsi 720 minutes.*outside goal, rsi 840 minutes, sma 600 minutes/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Report all tied closest sources and prefer more saved periods over fewer extras',async()=>{
 const f=await evidence29();assert.match(await f.voice('Find closest goal samples'),/gold 1 hour, silver 15 minutes.*Matched 1 of 2/i);
 Object.assign(f.state,{market:'oil',frame:'1h',indicators:['EMA 20','RSI 12','SMA 10','ATR 20']});await f.voice('Sample current chart');f.state.frame='30m';
 assert.match(await f.voice('Find closest goal samples'),/Closest, oil 1 hour.*Matched 2 of 2/i);f.live.dispose();
});
for(const [mode,expected] of [['confirmed goal',[40]],['goal and majority',[40,24,28,20]],['goal first',[40,24,20]]]){
 test('Apply '+mode+' additions independently without replacing the saved goal',async()=>{
  const f=await evidence29();await f.voice('Preview '+mode+' additions');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),expected);
  assert.match(await f.voice('Review voice study goal'),/ema 20, rsi 12/i);f.live.dispose();
 });
}
test('Revoke sample-based goal approval immediately when the goal is cleared',async()=>{
 const f=await evidence29();await f.voice('Preview goal first additions');assert.equal(f.asked.length,1);
 await f.voice('Forget voice study goal');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function cover29(){
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 10']};
 const f=await grid29(['Add ATR 10','Add RSI 14','Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 const focus=(market,frame,indicators)=>Object.assign(state,{market,frame,indicators});
 focus('silver','15m',['RSI 56']);await f.voice('Sample current chart');
 focus('oil','30m',['RSI 28']);await f.voice('Sample current chart');
 focus('gold','5m',[]);return {...f,state,focus};
}
test('Search for the smallest source sets explaining every missing saved study and report essential sources',async()=>{
 const f=await cover29();assert.match(await f.voice('Find goal cover'),/count 2.*1 and 2 or 1 and 3.*Required in all, 1\./i);
 f.state.indicators=['RSI 168'];assert.match(await f.voice('Find goal cover'),/count 1.*choices, 1\./i);f.live.dispose();
});
test('Simulate source exclusion without deleting observations or partially applying uncovered goals',async()=>{
 const f=await cover29();assert.match(await f.voice('Preview goal cover without sample 1'),/Missing from all sources, ema 1200 minutes, atr 600 minutes/i);
 assert.match(await f.voice('Read chart sample 1'),/gold 1 hour/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Avoid treating multiple time frames of one market as independent corroboration',async()=>{
 const f=await cover29();f.focus('gold','15m',['EMA 80','ATR 40']);await f.voice('Sample current chart');f.focus('gold','5m',[]);
 assert.match(await f.voice('Find redundant goal cover'),/Only one market, ema 1200 minutes, atr 600 minutes/i);f.live.dispose();
});
test('Use complementary evidence to add all saved gaps after approval',async()=>{
 const f=await cover29();await f.voice('Preview goal cover');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[240,120,168]);f.live.dispose();
});
test('Preview only after confirming independent market coverage of each missing requirement',async()=>{
 const f=await cover29();f.focus('silver','30m',['EMA 40','ATR 20']);await f.voice('Sample current chart');f.focus('gold','5m',['EMA 240']);
 assert.match(await f.voice('Find redundant goal cover'),/count 4/);await f.voice('Preview redundant goal cover');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[120,168]);f.live.dispose();
});
async function stagger29(){
 let now=0;const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const f=await grid29(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 const sample=async(t,market,frame,indicators)=>{now=t;Object.assign(state,{market,frame,indicators});await f.voice('Sample current chart');};
 await sample(20000,'silver','1h',['EMA 20']);await sample(40000,'silver','15m',['EMA 80']);
 Object.assign(state,{market:'oil',frame:'30m',indicators:[]});return {...f,state,time:t=>now=t};
}
test('Forecast survival past the first expiry and distinguish insufficient chart count',async()=>{
 const f=await stagger29();assert.match(await f.voice('Forecast goal cover'),/expiry in 80 seconds.*fails in 100 seconds.*Lost durations, none.*Fewer than two/i);f.live.dispose();
});
test('Forecast the earlier loss of a distinct market even with several matching charts',async()=>{
 const f=await stagger29();assert.match(await f.voice('Forecast redundant goal cover'),/fails in 80 seconds.*ema 1200 minutes/i);f.live.dispose();
});
test('Compute interchangeable minimum refresh plans at the exact expiry boundary',async()=>{
 const f=await stagger29();assert.match(await f.voice('Plan goal cover for 99 seconds'),/No refresh needed/i);
 assert.match(await f.voice('Plan goal cover for 100 seconds'),/count 1.*sample 1 before 80 seconds or sample 2 before 100 seconds.*all, none/i);f.live.dispose();
});
test('Identify unavoidable refreshes under distinct market constraints without extending deadlines',async()=>{
 const f=await stagger29();assert.match(await f.voice('Plan redundant goal cover for 105 seconds'),/count 1.*sample 1 before 80 seconds.*all, 1/i);
 f.time(120000);assert.match(await f.voice('Read chart sample 1'),/expired/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Order multiple required observations by deadline and never schedule real actions',async()=>{
 const f=await stagger29();f.time(100000);assert.match(await f.voice('Plan redundant goal cover for 70 seconds'),/count 2.*sample 1 before 20 seconds then sample 2 before 40 seconds.*or sample 1 before 20 seconds then sample 3 before 60 seconds/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
const route29=async()=>{
 const f=await stagger29();f.time(100000);await f.voice('Plan redundant goal cover for 70 seconds');
 return f;
};
test('Choose a deadline-ordered route without navigation and inspect the next verified target',async()=>{
 const f=await route29();assert.match(await f.voice('Choose refresh route 2'),/sample 1, gold 1 hour.*20 seconds.*oil 30 minutes/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Navigate to the selected source, require focus verification, advance and return to the original chart',async()=>{
 const f=await route29();await f.voice('Choose refresh route 2');await f.voice('Open next sample');
 assert.match(await f.voice('Refresh route sample'),/Verify the indicators/i);
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});assert.match(await f.voice('Refresh route sample'),/1 remaining/);
 await f.voice('Open next sample');Object.assign(f.state,{market:'silver',frame:'15m',indicators:['EMA 80']});await f.voice('Refresh route sample');
 await f.voice('Return to destination chart');assert.deepEqual(f.calls.map(x=>[x.do,x.market,x.frame]),[['chart','xau','1h'],['chart','xag','15m'],['chart','wtico','30m']]);f.live.dispose();
});
test('Hold the route when the observed studies diverge and retain the destination for recovery',async()=>{
 const f=await route29();await f.voice('Choose refresh route 1');Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 21']});
 assert.match(await f.voice('Refresh route sample'),/Observation changed/);assert.match(await f.voice('Open next sample'),/Sample set changed/);
 await f.voice('Return to destination chart');assert.equal(f.calls.length,1);f.live.dispose();
});
test('Prevent stale route navigation when the next source expired or the user canceled',async()=>{
 const f=await route29();await f.voice('Choose refresh route 2');f.time(120000);assert.match(await f.voice('Open next sample'),/expired/);
 await f.voice('Cancel refresh route');await f.voice('Return to destination chart');assert.deepEqual(f.asked,[]);f.live.dispose();
});
async function partialRoute29(){
 const f=await route29();await f.voice('Choose refresh route 1');Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});
 await f.voice('Refresh route sample');f.time(130000);return f;
}
test('Recalculate remaining routes from a source chart preserving completed visits and the deadline',async()=>{
 const f=await partialRoute29();assert.match(await f.voice('Replan refresh route'),/deadline in 40 seconds.*sample 2 or sample 3/i);
 await f.voice('Choose refresh route 2');await f.voice('Open next sample');assert.equal(f.calls[0].frame,'15m');f.live.dispose();
});
test('Bypass an unavailable source without erasing the observation',async()=>{
 const f=await partialRoute29();assert.match(await f.voice('Replan refresh route without sample 2'),/Remaining routes, sample 3\./i);
 assert.match(await f.voice('Read chart sample 2'),/silver 1 hour/i);f.live.dispose();
});
test('Report lost independent market coverage after a changed observation',async()=>{
 const f=await route29();await f.voice('Choose refresh route 1');Object.assign(f.state,{market:'gold',frame:'1h',indicators:[]});await f.voice('Refresh route sample');
 assert.match(await f.voice('Replan refresh route'),/Insufficient support, ema 1200 minutes/i);await f.voice('Return to destination chart');assert.equal(f.calls[0].market,'wtico');f.live.dispose();
});
async function completed29(){
 const f=await partialRoute29();Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20']});await f.voice('Refresh route sample');
 Object.assign(f.state,{market:'oil',frame:'30m',indicators:[]});return f;
}
test('Verify sustained support and destination consistency before previewing the original goal',async()=>{
 const f=await completed29();assert.match(await f.voice('Verify refresh route'),/coverage verified.*2 market/i);f.state.indicators.push('ATR 15');
 assert.match(await f.voice('Preview route additions'),/Destination studies changed/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Apply route additions with original redundancy and cancel approval on route expiration',async()=>{
 for(const expire of [false,true]){
  const f=await completed29();await f.voice('Preview route additions');assert.equal(f.asked.length,1);assert.deepEqual(f.calls,[]);
  if(expire)f.time(170000);await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),expire?[]:[40]);f.live.dispose();
 }
});
test('Rank routes by minimum deadline margin including a return leg',async()=>{
 const f=await stagger29();await f.voice('Plan goal cover for 100 seconds');
 assert.match(await f.voice('Check refresh pace at 10 seconds per visit'),/routes 2.*80 seconds including return.*return/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Identify an infeasible source deadline even when the total trip would fit',async()=>{
 const f=await route29();assert.match(await f.voice('Check refresh pace at 20 seconds per visit'),/No route fits.*sample 1/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recalculate pace for only the remaining visits after elapsed time',async()=>{
 const f=await partialRoute29();assert.match(await f.voice('Check refresh pace at 6 seconds per visit'),/Remaining visits fit.*4 seconds.*sample 2/i);f.live.dispose();
});
test('Show only sources that can support each requirement through the original deadline',async()=>{
 const f=await completed29();const s=await f.voice('Explain route support');
 assert.match(s,/ema 1200 minutes.*sample 1 gold.*sample 2 silver/i);assert.doesNotMatch(s,/sample 3/);f.live.dispose();
});
test('Expiry of an unrelated transient sample does not invalidate fully supported route approval',async()=>{
 const f=await completed29();await f.voice('Preview route additions');assert.equal(f.asked.length,1);
 f.time(161000);await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[40]);f.live.dispose();
});
const optimize29='Optimize refresh visits at 5 seconds plus 2 seconds per market change';
test('Include market switches and the return chart when ranking visit sequences',async()=>{
 const f=await route29();assert.match(await f.voice(optimize29),/2 optimal sequences.*margin 13 seconds.*Return in 21 seconds.*3 market changes/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Show cumulative arrival estimates and subtract elapsed decision time',async()=>{
 const f=await route29();await f.voice(optimize29);f.time(104000);
 assert.match(await f.voice('Read timed route 2'),/sample 1 in 7 seconds.*sample 3 in 14 seconds.*remaining margin 9 seconds/i);f.live.dispose();
});
test('Choose one of two equivalent timed paths then visit the intended second chart',async()=>{
 const f=await route29();await f.voice(optimize29);await f.voice('Choose timed route 2');assert.deepEqual(f.asked,[]);
 await f.voice('Open next sample');Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});
 await f.voice('Refresh route sample');await f.voice('Open next sample');
 assert.deepEqual(f.calls.map(s=>s.frame),['1h','15m']);f.live.dispose();
});
test('Reject a consumed timing margin even before the underlying sample expires',async()=>{
 const f=await route29();await f.voice(optimize29);f.time(113000);assert.match(await f.voice('Choose timed route 1'),/margin elapsed/);
 await f.voice('Open next sample');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reorder visits when the starting market makes deadline order less efficient',async()=>{
 const f=await stagger29();f.time(50000);await f.voice('Plan redundant goal cover for 115 seconds');f.state.market='silver';
 assert.match(await f.voice('Optimize refresh visits at 3 seconds plus 28 seconds per market change'),/optimal/i);
 const read=await f.voice('Read timed route 1');assert.match(read,/Sample 2 in 3 seconds.*Sample 1 in 34 seconds.*Return in 65 seconds/i);f.live.dispose();
});
async function scheduled29(){
 const f=await route29();await f.voice(optimize29);await f.voice('Choose timed route 1');return f;
}
test('Recompute the binding deadline from the actual market after interruption',async()=>{
 const f=await scheduled29();f.state.market='gold';f.time(110000);
 assert.match(await f.voice('Check remaining timing'),/Return in 19 seconds.*under 5 seconds.*sample 1/i);f.live.dispose();
});
test('Stop a timed departure after a pause consumes slack but permit return',async()=>{
 const f=await scheduled29();f.time(113000);assert.match(await f.voice('Open next sample'),/no longer fits/);assert.deepEqual(f.calls,[]);
 f.state.market='silver';await f.voice('Return to destination chart');assert.equal(f.calls.length,1);f.live.dispose();
});
test('Reuse timing assumptions from a new market without silently changing selection',async()=>{
 const f=await scheduled29();f.time(113000);f.state.market='gold';
 assert.match(await f.voice('Reoptimize remaining visits'),/Minimum margin 2 seconds/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Proactively identify the next limiting visit after slow arrival',async()=>{
 const f=await scheduled29();await f.voice('Open next sample');Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});f.time(119000);
 assert.match(await f.voice('Refresh route sample'),/Updated sample 1.*under 14 seconds.*sample 2/);f.live.dispose();
});
const inverse29='Optimize refresh visits with 2 seconds per market change';
test('Solve the largest whole visit allowance and navigate using the resulting sequence',async()=>{
 const f=await route29();assert.match(await f.voice(inverse29),/Maximum whole seconds per visit, 17.*margin 1 seconds/i);
 await f.voice('Choose timed route 2');await f.voice('Open next sample');assert.equal(f.calls[0].frame,'1h');f.live.dispose();
});
test('Respect a protected margin on the return even when every sample would arrive early',async()=>{
 const f=await stagger29();await f.voice('Plan redundant goal cover for 85 seconds');
 assert.match(await f.voice(inverse29+' keeping 10 seconds spare'),/per visit, 35.*Return in 74 seconds/);f.live.dispose();
});
test('Keep requested reserve when decisions consume some of a previously feasible margin',async()=>{
 const f=await route29();await f.voice(optimize29+' keeping 10 seconds spare');f.time(103000);
 assert.match(await f.voice('Choose timed route 1'),/margin elapsed/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Offer the feasible pace after a failed estimate without replacing a selected route',async()=>{
 const f=await scheduled29();assert.match(await f.voice('Optimize refresh visits at 20 seconds plus 2 seconds per market change'),/At most 17 seconds/);
 assert.match(await f.voice('Check remaining timing'),/Return in 21 seconds/);f.live.dispose();
});
test('Apply reserve at departure after selection and during reoptimization',async()=>{
 const f=await route29();await f.voice(optimize29+' keeping 10 seconds spare');await f.voice('Choose timed route 1');f.time(103000);
 assert.match(await f.voice('Open next sample'),/no longer fits/);assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Reoptimize remaining visits'),/At most 4 seconds/);f.live.dispose();
});
async function afterGold29(){
 const f=await scheduled29();Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});f.time(110000);
 const update=await f.voice('Refresh route sample');return {...f,update};
}
test('Suggest an equivalent later source without silently switching the selected chart',async()=>{
 const f=await afterGold29();assert.match(f.update,/Sample 3 offers 20 more seconds/);
 await f.voice('Open next sample');assert.equal(f.calls[0].frame,'1h');f.live.dispose();
});
test('Recover after the selected second sample expired and verify the original goal end to end',async()=>{
 const f=await afterGold29();f.time(141000);
 assert.match(await f.voice('Reoptimize remaining visits'),/Option 1 uses sample 3 instead/);
 await f.voice('Choose timed route 1');await f.voice('Open next sample');assert.equal(f.calls[0].frame,'15m');
 Object.assign(f.state,{market:'silver',frame:'15m',indicators:['EMA 80']});f.time(149000);await f.voice('Refresh route sample');
 await f.voice('Return to destination chart');Object.assign(f.state,{market:'oil',frame:'30m',indicators:[]});f.time(156000);
 assert.match(await f.voice('Verify refresh route'),/Coverage verified/);f.live.dispose();
});
test('Distinguish loss of evidence from insufficient speed and respect exclusions',async()=>{
 const f=await route29();await f.voice('Replan refresh route without sample 3');await f.voice(optimize29);await f.voice('Choose timed route 1');
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});await f.voice('Refresh route sample');f.time(141000);
 assert.match(await f.voice('Reoptimize remaining visits'),/No timing change.*Lost market support for ema 1200/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Avoid pointless refreshes when the destination cannot express saved periods',async()=>{
 const f=await cover29();f.state.frame='4h';assert.match(await f.voice('Plan goal cover for 100 seconds'),/cannot fix the interval.*atr 600.*rsi 840/i);f.live.dispose();
});
test('Skip a nearer interval when it would lose its own essential supporting sample',async()=>{
 const f=await cover29();f.state.frame='4h';assert.match(await f.voice('Find best goal interval'),/gold 30 minutes.*ema 40.*atr 20.*rsi 28/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Switch to a supported interval, then skip indicators discovered after landing',async()=>{
 const f=await cover29();f.state.frame='4h';await f.voice('Open best goal interval');
 assert.deepEqual(f.calls.map(x=>x.frame),['30m']);f.focus('gold','30m',['EMA 40']);
 await f.voice('Preview goal cover');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,28]);f.live.dispose();
});
test('Refuse to weaken a two-market requirement to get an exact interval',async()=>{
 const f=await cover29();f.state.frame='4h';assert.match(await f.voice('Open best redundant goal interval'),/No exact interval/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function switched29(){
 const f=await cover29();f.state.frame='4h';await f.voice('Open best goal interval');f.focus('gold','30m',['EMA 40']);return f;
}
test('Audit the actual landing against the saved goal and remember the original chart',async()=>{
 const f=await switched29();assert.match(await f.voice('Review interval switch'),/Already present, 1.*Missing, 2.*Original chart, gold 4 hours/i);f.live.dispose();
});
test('Continue a switch only from the intended destination and preview the remaining work',async()=>{
 const f=await switched29();f.state.market='oil';assert.match(await f.voice('Continue interval switch'),/Expected gold.*oil/);
 assert.equal(f.asked.length,1);f.state.market='gold';await f.voice('Continue interval switch');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,28]);f.live.dispose();
});
test('Return to the prior chart even when evidence has changed without changing indicators',async()=>{
 const f=await switched29();await f.voice('Forget chart sample 1');assert.match(await f.voice('Continue interval switch'),/observations changed/);
 await f.voice('Undo interval switch');assert.deepEqual(f.calls.map(x=>x.frame),['30m','4h']);f.live.dispose();
});
test('Cancel interval follow-up invalidates an outstanding approval',async()=>{
 const f=await switched29();await f.voice('Continue interval switch');assert.equal(f.asked.length,2);
 await f.voice('Cancel interval switch');await f.voice('Apply chart setup');assert.equal(f.calls.length,1);f.live.dispose();
});
test('Explain duration drift and separate wrong periods from unrelated studies',async()=>{
 const f=await cover29();f.focus('gold','4h',['EMA 20','SMA 9']);await f.voice('Open best goal interval');f.state.frame='30m';
 const report=await f.voice('Diagnose interval switch');assert.match(report,/ema 20 now spans 600 instead of 4800 minutes/i);
 assert.match(report,/missing study types, ema 20\. Still needed, ema 40/i);f.live.dispose();
});
test('Catch partial application using actual destination indicators and preview just the remainder',async()=>{
 const f=await switched29();await f.voice('Continue interval switch');await f.voice('Apply chart setup');f.state.indicators.push('ATR 20');
 assert.match(await f.voice('Verify interval switch'),/Still missing, rsi 28.*retained/i);
 await f.voice('Continue interval switch');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[20,28,28]);f.live.dispose();
});
test('Report collateral indicator loss even when all saved goal periods are present',async()=>{
 const f=await switched29();f.state.indicators.push('SMA 9');await f.voice('Continue interval switch');await f.voice('Apply chart setup');
 f.state.indicators=['EMA 40','ATR 20','RSI 28'];assert.match(await f.voice('Verify interval switch'),/All saved periods visible.*lost, sma 9/i);f.live.dispose();
});
test('Reassess changed sources without moving the destination or approving the old preview',async()=>{
 const f=await switched29();await f.voice('Continue interval switch');await f.voice('Forget chart sample 2');
 assert.match(await f.voice('Reassess interval switch'),/Rechecked 2 sources/i);await f.voice('Apply chart setup');assert.equal(f.calls.length,1);
 await f.voice('Continue interval switch');await f.voice('Apply chart setup');assert.equal(f.calls.filter(s=>s.do==='ind').length,2);f.live.dispose();
});
test('Retries keep the original indicator baseline and also protect newly visible studies',async()=>{
 const f=await switched29();f.state.indicators.push('SMA 9');await f.voice('Continue interval switch');await f.voice('Apply chart setup');
 f.state.indicators=['EMA 40','ATR 20'];await f.voice('Continue interval switch');await f.voice('Apply chart setup');
 f.state.indicators=['EMA 40','RSI 28'];assert.match(await f.voice('Verify interval switch'),/lost, sma 9, atr 20/i);f.live.dispose();
});
async function lost29(extra=['SMA 9']){
 const f=await switched29();f.state.indicators.push(...extra);await f.voice('Continue interval switch');await f.voice('Apply chart setup');
 f.calls.length=0;f.state.indicators=['ATR 20'];return f;
}
test('Recover only prior non-goal settings after a source is forgotten',async()=>{
 const f=await lost29();await f.voice('Forget chart sample 1');await f.voice('Restore interval switch');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9]);f.live.dispose();
});
test('Combine collateral repair and supported goal gaps in one approved setup without duplicates',async()=>{
 const f=await lost29();await f.voice('Repair interval switch');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9,40,28]);f.live.dispose();
});
test('Invalidate repair after manual restoration before approval',async()=>{
 const f=await lost29();await f.voice('Restore interval switch');f.state.indicators.push('SMA 9');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reject combined recovery when supporting samples change before approval',async()=>{
 const f=await lost29();await f.voice('Repair interval switch');await f.voice('Forget chart sample 1');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reject oversized repair and let the user restore collateral first',async()=>{
 const f=await lost29(['SMA 9','EMA 10','ATR 5','RSI 14','WMA 50','HMA 12']);assert.match(await f.voice('Repair interval switch'),/requires 8 additions/);
 await f.voice('Restore interval switch');await f.voice('Apply chart setup');assert.equal(f.calls.filter(x=>x.do==='ind').length,6);f.live.dispose();
});
test('Respect intentional deletions across a combined repair and distinguish them from remaining losses',async()=>{
 const f=await lost29(['SMA 9','WMA 14']);assert.match(await f.voice('Leave SMA 9 out of recovery'),/Excluded sma 9/i);
 await f.voice('Repair interval switch');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,40,28]);
 f.state.indicators=['EMA 40','ATR 20','RSI 28','WMA 14'];assert.match(await f.voice('Verify interval switch'),/non-excluded studies retained.*omitted, sma 9/i);f.live.dispose();
});
test('Clarify ambiguous omitted study before changing a recovery plan',async()=>{
 const f=await lost29(['SMA 9','SMA 14']);assert.match(await f.voice('Leave SMA out of recovery'),/Specify one missing period, sma 9, sma 14/i);
 assert.match(await f.voice('Review recovery exclusions'),/none/i);await f.voice('Leave SMA 14 out of recovery');await f.voice('Restore interval switch');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9]);f.live.dispose();
});
test('Do not weaken the saved goal via recovery preferences',async()=>{
 const f=await lost29();assert.match(await f.voice('Leave EMA 40 out of recovery'),/belongs to the saved goal/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Changing restoration preferences invalidates approval and reset restores eligibility',async()=>{
 const f=await lost29();await f.voice('Restore interval switch');await f.voice('Leave SMA out of recovery');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Reset recovery exclusions');await f.voice('Restore interval switch');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9]);f.live.dispose();
});
async function staged29(){
 const f=await lost29(['SMA 9','EMA 10','ATR 5','RSI 14','WMA 50','HMA 12']);
 await f.voice('Stage interval switch');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 const first=f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n);assert.deepEqual(first,[40,28,9,10,5,14,50]);
 f.calls.length=0;return f;
}
test('Stage oversized repair goal first and verify each separate approval on the landed chart',async()=>{
 const f=await staged29();f.state.indicators.push('EMA 40','RSI 28','SMA 9','EMA 10','ATR 5','RSI 14','WMA 50');
 await f.voice('Resume interval switch');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[12]);
 f.state.indicators.push('HMA 12');assert.match(await f.voice('Resume interval switch'),/Recovery verified/);f.live.dispose();
});
test('Identify unfinished steps and recompute only residual work after a partial stage',async()=>{
 const f=await staged29();f.state.indicators.push('EMA 40','RSI 28','SMA 9');
 assert.match(await f.voice('Resume interval switch'),/incomplete, ema 10, atr 5, rsi 14, wma 50/i);assert.deepEqual(f.calls,[]);
 await f.voice('Stage interval switch');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[10,5,14,50,12]);f.live.dispose();
});
test('Pause staged recovery when the previous destination lost a study during the first stage',async()=>{
 const f=await staged29();f.state.indicators=['EMA 40','RSI 28','SMA 9','EMA 10','ATR 5','RSI 14','WMA 50'];
 assert.match(await f.voice('Resume interval switch'),/disappeared, atr 20/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Avoid staged repairs whose final state cannot be inspected',async()=>{
 const f=await lost29(['SMA 9','EMA 10','ATR 5','RSI 14','WMA 50','HMA 12','EMA 11','SMA 8','ATR 9']);
 assert.match(await f.voice('Stage interval switch'),/Cannot verify the final chart/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Protect active studies and missing goal periods when the requested total is impossible',async()=>{
 const f=await lost29();f.state.indicators.push('HMA 5');
 assert.match(await f.voice('Choose recovery budget 3'),/at least 4 slots/i);
 assert.match(await f.voice('Review recovery exclusions'),/none/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Maximize distinct study types without silently accepting the exclusions',async()=>{
 const f=await lost29(['EMA 10','WMA 50','WMA 9','SMA 8']);
 assert.match(await f.voice('Compare recovery budget 5'),/5 study types.*wma 50, sma 8.*Leave out, ema 10, wma 9/i);
 assert.match(await f.voice('Review recovery exclusions'),/none/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Use an explicit preference to break a recovery tie and stage only the selected studies',async()=>{
 const f=await lost29(['EMA 10','WMA 50','SMA 8']);
 assert.match(await f.voice('Choose recovery budget 4 favoring SMA'),/Optional additions, sma 8/i);assert.deepEqual(f.calls,[]);
 await f.voice('Stage interval switch');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,28,8]);f.live.dispose();
});
test('Fit oversized recovery into eleven readable settings without reintroducing prior exclusions',async()=>{
 const f=await lost29(['SMA 9','EMA 10','ATR 5','RSI 14','WMA 50','HMA 12','EMA 11','SMA 8','ATR 9']);
 await f.voice('Leave SMA 9 out of recovery');await f.voice('Choose recovery budget 10');
 assert.match(await f.voice('Review recovery exclusions'),/sma 9, atr 9/i);
 await f.voice('Stage interval switch');await f.voice('Apply chart setup');assert.equal(f.calls.filter(x=>x.do==='ind').length,7);f.live.dispose();
});
test('Recheck the chosen total on chart changes even if all optional studies initially fit',async()=>{
 const f=await lost29();await f.voice('Choose recovery budget 4');f.state.indicators.push('HMA 5','WMA 12');
 assert.match(await f.voice('Repair interval switch'),/chosen limit of 4/);assert.match(await f.voice('Continue interval switch'),/chosen limit of 4/);
 await f.voice('Reset recovery exclusions');await f.voice('Stage interval switch');await f.voice('Apply chart setup');assert.equal(f.calls.filter(x=>x.do==='ind').length,3);f.live.dispose();
});
test('Rebalance an expanded budget without reviving explicitly removed indicators',async()=>{
 const f=await lost29(['SMA 9','WMA 50','EMA 10']);await f.voice('Leave SMA 9 out of recovery');
 await f.voice('Choose recovery budget 3');await f.voice('Rebalance recovery budget 5');await f.voice('Stage interval switch');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,28,50,10]);f.live.dispose();
});
test('Require an exact optional period even if diversity alone would pick another study',async()=>{
 const f=await lost29(['SMA 9','EMA 10','EMA 12']);await f.voice('Choose recovery budget 4 keeping EMA 12');
 await f.voice('Stage interval switch');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,28,12]);f.live.dispose();
});
test('Infeasible required period leaves the last budget in force',async()=>{
 const f=await lost29(['SMA 9','EMA 10']);await f.voice('Choose recovery budget 4');
 assert.match(await f.voice('Rebalance recovery budget 3 keeping EMA 10'),/needs at least 4 slots/);
 assert.match(await f.voice('Review recovery exclusions'),/ema 10/i);f.live.dispose();
});
test('Undo a rebalance, retire stale approval and preserve newer explicit exclusions',async()=>{
 const f=await lost29(['SMA 9','EMA 10','WMA 50']);await f.voice('Choose recovery budget 5');await f.voice('Rebalance recovery budget 6');
 await f.voice('Leave SMA 9 out of recovery');await f.voice('Stage interval switch');await f.voice('Undo recovery budget');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Restore interval switch');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[50]);f.live.dispose();
});
test('Promote a deferred study to an explicit exclusion before rebalancing',async()=>{
 const f=await lost29(['SMA 9','EMA 10']);await f.voice('Choose recovery budget 3');await f.voice('Leave EMA 10 out of recovery');await f.voice('Rebalance recovery budget 5');
 assert.match(await f.voice('Review recovery exclusions'),/restoration, ema 10\./i);f.live.dispose();
});
test('Solve the smallest total retaining every type plus a mandatory duplicate type period',async()=>{
 const f=await lost29(['SMA 9','SMA 14','EMA 10','WMA 50']);
 assert.match(await f.voice('Choose recovery budget compact keeping EMA 10'),/limit, 6.*Keep 5 study types/i);
 await f.voice('Stage interval switch');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,28,9,10,50]);f.live.dispose();
});
test('Explain the type sacrificed to protect a duplicate period',async()=>{
 const f=await lost29(['EMA 10','WMA 50']);assert.match(await f.voice('Compare recovery budget 4 keeping EMA 10'),/costs one study type/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Explain the next slot using the requested preference even when it breaks a tie',async()=>{
 const f=await lost29(['EMA 10','WMA 50','SMA 9']);assert.match(await f.voice('Compare recovery budget 3 favoring SMA'),/One more slot restores sma 9 and adds a new type/i);
 assert.match(await f.voice('Compare recovery budget 5'),/ema 10 without adding a new type/i);f.live.dispose();
});
test('Detect an excluded study restored outside the preview without removing it',async()=>{
 const f=await lost29();await f.voice('Leave SMA 9 out of recovery');f.state.indicators.push('SMA 9');
 assert.match(await f.voice('Verify interval switch'),/Already back on chart, sma 9/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Never declare staged success when outside additions exceed the agreed total',async()=>{
 const f=await lost29();await f.voice('Choose recovery budget 4');await f.voice('Stage interval switch');await f.voice('Apply chart setup');
 f.state.indicators.push('EMA 40','RSI 28','SMA 9','WMA 50');assert.match(await f.voice('Resume interval switch'),/exceeds the chosen limit by 1/i);
 assert.match(await f.voice('Verify interval switch'),/Above the chosen limit by 1/i);f.live.dispose();
});
