import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk32(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks32,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
const Tasks32=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid32(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk32(false,{ask:async (q,check)=>{const steps=Tasks32.plan(q),r=await (check?Tasks32.runVoicePreview(steps,env,check):Tasks32.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
async function timed32(){
 let now=0;const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const f=await grid32(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 const add=async(t,market,frame,indicators)=>{now=t;Object.assign(state,{market,frame,indicators});await f.voice('Sample current chart')};
 await add(40000,'gold','30m',[]);await add(60000,'silver','1h',['EMA 20']);await add(70000,'silver','30m',[]);now=80000;
 return {...f,state,time:t=>now=t};
}
async function pace32(){
 const f=await timed32();Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20']});
 await f.voice('Plan uniform market review');await f.voice('Choose market review 1');return f;
}
async function checked32(){
 const f=await pace32();f.state.indicators.push('SMA 10','ATR 5');await f.voice('Verify market review');
 f.time(90000);Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20','SMA 10','RSI 14']});await f.voice('Verify market review');f.time(95000);return f;
}
async function transfer32(){
 const f=await checked32();Object.assign(f.state,{market:'oil',frame:'30m',indicators:[]});return f;
}
test('Read a comparison relative to a chosen verified panel without navigating',async()=>{
 const f=await checked32();assert.match(await f.voice('Read verified comparison from sample 3'),/first panel, silver.*gold.*2 matching durations/i);
 assert.match(await f.voice('Preview verified comparison from sample 4'),/choose a checked/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Open an approved grid without duplicating existing studies',async()=>{
 const f=await checked32();await f.voice('Preview verified comparison');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].do,'charts');assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'},{k:'xag',tf:'1h'}]);f.live.dispose();
});
test('Report stale sources and revalidate at approval without silently dropping panels',async()=>{
 const f=await checked32();assert.match(await f.voice('Preview verified comparison within 10 seconds'),/recheck samples 3/i);
 await f.voice('Preview verified comparison within 20 seconds');f.time(101000);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Block approval when a chart gains an unexpected study',async()=>{
 const f=await checked32();await f.voice('Preview verified comparison');f.state.indicators.push('ATR 9');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Avoid reading the literal approval phrase back into the microphone during a short preview',async()=>{
 const f=await checked32();const spoken=await f.voice('Preview verified comparison from sample 3');
 assert.match(spoken,/two minutes/i);assert.doesNotMatch(spoken,/apply chart setup/i);
 await f.voice('Apply chart setup');assert.equal(f.asked.length,2);assert.equal(f.calls[0].list[0].k,'xag');f.live.dispose();
});
async function trio32(tie=false,third=false,budget="",wide=false,four=false){
 const common=scale=>wide?[1,2,3,4,5,6].map(i=>"SMA "+i*scale):[];
 let now=0;
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20','ATR 5','RSI 14']};
 if(third==='sparse')state.indicators.pop();else if(third)state.indicators.push('WMA 8');
 const f=await grid32(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 const set=i=>Object.assign(state,[
  {market:'gold',frame:'1h',indicators:['EMA 20','ATR 5',...(third==='sparse'?[]:['RSI 14']),...(third===true?['WMA 8']:[])]},
  {market:'silver',frame:'30m',indicators:['EMA 40','ATR 10','RSI 28',...common(2)]},
  {market:'oil',frame:'1h',indicators:['EMA 20',...(tie?['ATR 5','RSI 14']:['WMA 8']),...common(1)]},
  {market:'eurusd',frame:'1h',indicators:['EMA 20','ATR 5','RSI 14','WMA 8']}
 ][i]);
 for(const i of [1,2]){set(i);await f.voice('Sample current chart')}
 if(four){set(3);await f.voice('Sample current chart');set(2)}
 await f.voice('Plan market review'+budget);await f.voice('Choose market review 1');
 for(const i of (four?[2,0,1,3]:[2,0,1])){now+=1000;set(i);await f.voice('Verify market review')}
 if(four)set(1);
 return {...f,state,set,time:t=>now=t};
}
test('Compare optional study similarity by duration across three markets and mixed intervals',async()=>{
 const f=await trio32();assert.match(await f.voice('Read verified pair closest'),/samples 1 and 2.*2 of 2 distinct durations shared/i);
 await f.voice('Preview verified pair closest');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xau',tf:'1h'},{k:'xag',tf:'30m'}]);f.live.dispose();
});
test('Resolve a tie explicitly and honor the selected order in the approved comparison',async()=>{
 const f=await trio32();assert.match(await f.voice('Preview verified pair most different'),/tied sample pairs.*3 and 1.*3 and 2/i);assert.deepEqual(f.asked,[]);
 await f.voice('Preview verified pair 2 and 3');await f.voice('Apply chart setup');assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'30m'},{k:'wtico',tf:'1h'}]);f.live.dispose();
});
test('Explain exclusive settings in minutes and reject self comparisons',async()=>{
 const f=await trio32();assert.match(await f.voice('Read verified pair 3 and 2'),/only on 3, wma 480 minutes.*only on 2, atr 300 minutes, rsi 840 minutes/i);
 assert.match(await f.voice('Preview verified pair 2 and 2'),/two distinct/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Never arbitrarily select a pair when all durations match',async()=>{
 const f=await trio32(true);assert.match(await f.voice('Preview verified pair closest'),/tied sample pairs.*no preview/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('An ambiguous replacement request revokes a prior comparison approval',async()=>{
 const f=await trio32();await f.voice('Preview verified pair closest');await f.voice('Preview verified pair most different');
 await f.voice('Apply chart setup');assert.equal(f.asked.length,2);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Anchor the ranked pair on the requested chart even when it was checked last',async()=>{
 const f=await trio32();await f.voice('Preview verified pair closest from sample 2');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'xag',tf:'30m'},{k:'xau',tf:'1h'}]);f.live.dispose();
});
test('Constrain comparisons by interval before scoring and refuse impossible combinations',async()=>{
 const f=await trio32();assert.match(await f.voice('Read verified pair closest on same intervals'),/samples 3 and 1/i);
 assert.match(await f.voice('Read verified pair closest on different intervals'),/samples 1 and 2/i);
 assert.match(await f.voice('Preview verified pair closest from sample 2 on same intervals'),/no checked pair/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Require supporting studies beyond the common goal before comparing',async()=>{
 const f=await trio32();assert.match(await f.voice('Read verified pair most different sharing 2 studies'),/samples 1 and 2/i);
 assert.match(await f.voice('Preview verified pair 3 and 2 sharing 1 study'),/no eligible pair/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('An unrelated changed market does not block a named pair but remains required for global ranking',async()=>{
 const f=await trio32();f.set(2);f.state.indicators.push('ATR 8');await f.voice('Recheck verified charts');f.set(0);
 assert.match(await f.voice('Read verified pair closest'),/recheck changed/i);
 await f.voice('Preview verified pair 1 and 2');await f.voice('Apply chart setup');assert.equal(f.calls[0].list.length,2);f.live.dispose();
});
test('Resolve a previous tie by sample while retaining the original comparison scope',async()=>{
 const f=await trio32();await f.voice('Read verified pair most different from sample 3');
 assert.match(await f.voice('Preview tied pair with sample 4'),/outside the tie/i);
 await f.voice('Preview tied pair with sample 2');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list,[{k:'wtico',tf:'1h'},{k:'xag',tf:'30m'}]);f.live.dispose();
});
test('Explain the differences behind tied scores and minimize unmatched settings',async()=>{
 const f=await trio32();f.state.indicators.push('SMA 17');await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 await f.voice('Read verified pair most different');assert.match(await f.voice('Explain tied pairs'),/3 unmatched settings.*4 unmatched settings/i);
 await f.voice('Preview tied pair least changes');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['wtico','xau']);f.live.dispose();
});
test('Pick the pair with the most recent oldest check and refuse unresolved ties',async()=>{
 const f=await trio32(true);await f.voice('Read verified pair closest');assert.match(await f.voice('Preview tied pair least changes'),/tied sample pairs/i);
 f.time(5000);f.set(0);await f.voice('Recheck verified charts');f.set(1);await f.voice('Recheck verified charts');
 assert.match(await f.voice('Preview tied pair freshest'),/rank the pairs again/i);
 await f.voice('Read verified pair closest');await f.voice('Preview tied pair freshest');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['xau','xag']);f.live.dispose();
});
test('A tie follow-up inherits the original freshness deadline through approval',async()=>{
 const f=await trio32();await f.voice('Read verified pair most different within 3 seconds');
 await f.voice('Preview tied pair with sample 2');assert.equal(f.asked.length,1);
 f.time(4001);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('A follow-up ranking retains a sample constraint while multiple choices remain',async()=>{
 const f=await trio32(true);await f.voice('Read verified pair closest');
 assert.match(await f.voice('Preview tied pair with sample 3'),/tied sample pairs/i);
 assert.doesNotMatch(await f.voice('Explain tied pairs'),/samples 1 and 2/i);
 await f.voice('Preview tied pair with sample 2');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls[0].list.map(x=>x.k),['wtico','xag']);f.live.dispose();
});
test('Undo a tie filter and invalidate the pending layout',async()=>{
 const f=await trio32(true);await f.voice('Read verified pair closest');await f.voice('Preview tied pair with sample 3');await f.voice('Preview tied pair with sample 2');
 assert.match(await f.voice('Undo filter on tied pairs'),/3 tied pairs restored/i);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Explain tied pairs'),/samples 1 and 2/i);f.live.dispose();
});
test('Separate equally ranked pairs by exact interval feasibility without editing studies',async()=>{
 const f=await trio32();f.state.indicators.push('HMA 7');await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 await f.voice('Read verified pair most different');assert.match(await f.voice('Check feasibility of tied pairs'),/3 and 1, can match all durations.*3 and 2, interval on 3/i);
 await f.voice('Preview tied pair feasible');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.map(x=>x.do),['charts']);assert.deepEqual(f.calls[0].list.map(x=>x.k),['wtico','xau']);f.live.dispose();
});
test('Plan an exact two-way alignment without adding anything to a third market',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3');
 assert.match(await f.voice('Plan pair alignment'),/sample 2, add wma 16.*sample 3, add atr 5, add rsi 14/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Verify and navigate both directions, keeping previous studies and separate approvals',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');f.state.indicators.push('WMA 16');
 assert.match(await f.voice('Verify pair alignment'),/next sample 3/i);await f.voice('Open pair alignment');assert.equal(f.calls.at(-1).market,'wtico');
 f.set(2);await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.state.indicators.push('ATR 5','RSI 14');
 assert.match(await f.voice('Verify pair alignment'),/both markets now share/i);
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[16,5,14]);f.live.dispose();
});
test('An incompatible study on one side prevents partial work on either side',async()=>{
 const f=await trio32();f.state.indicators.push('HMA 9');await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 await f.voice('Read verified pair 2 and 3');assert.match(await f.voice('Plan pair alignment'),/hma 270 minutes incompatible on sample 3/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Carry comparison freshness through pair alignment approval',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 3 seconds');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');assert.equal(f.asked.length,1);f.time(4001);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function stalePair32(){
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 3 seconds');await f.voice('Plan pair alignment');
 f.state.indicators.push('WMA 16');await f.voice('Verify pair alignment');f.time(7000);return f;
}
test('Resume an interrupted pair with exact remaining work and oldest source first',async()=>{
 const f=await stalePair32();assert.match(await f.voice('Resume pair alignment'),/next sample 3.*remaining additions, 2.*sources 3, 2/i);
 await f.voice('Open source for pair alignment');assert.equal(f.calls[0].market,'wtico');f.live.dispose();
});
test('Refresh stale sources, explicitly renew, and complete only the outstanding chart',async()=>{
 const f=await stalePair32();await f.voice('Refresh source for pair alignment');assert.match(await f.voice('Renew pair alignment'),/recheck samples 3/i);
 f.set(2);await f.voice('Refresh source for pair alignment');assert.match(await f.voice('Renew pair alignment'),/evidence renewed/i);
 await f.voice('Preview pair alignment');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[5,14]);f.live.dispose();
});
test('Reject changes to duplicate counts and never extend a stale preview across renewal',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 3 seconds');await f.voice('Plan pair alignment');await f.voice('Preview pair alignment');
 f.time(7000);f.state.indicators.push('ATR 10');assert.match(await f.voice('Refresh source for pair alignment'),/differs/i);
 f.state.indicators.pop();await f.voice('Refresh source for pair alignment');f.set(2);await f.voice('Refresh source for pair alignment');
 f.set(1);await f.voice('Renew pair alignment');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Distinguish a completed refresh from adoption of the new checks',async()=>{
 const f=await stalePair32();await f.voice('Refresh source for pair alignment');f.set(2);
 assert.match(await f.voice('Resume pair alignment'),/recheck sources 3./i);
 await f.voice('Refresh source for pair alignment');assert.match(await f.voice('Resume pair alignment'),/all sources checked.*renew/i);f.live.dispose();
});
async function partialPair32(){
 const f=await trio32();f.set(2);await f.voice('Read verified pair 3 and 2');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.calls.length=0;f.state.indicators.push('RSI 14');return f;
}
test('Separate delayed additions from missing original copies in a pair',async()=>{
 const f=await partialPair32();f.state.indicators.shift();f.state.indicators.push('RSI 14');
 assert.match(await f.voice('Audit pair alignment'),/visible, rsi 14.*pending, atr 5.*lost copies, ema 20.*unexpected, rsi 14/i);
 await f.voice('Retry pair alignment');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Retry only the missing setting and verify the entire original target',async()=>{
 const f=await partialPair32();await f.voice('Retry pair alignment');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[5]);f.state.indicators.push('ATR 5');
 assert.match(await f.voice('Verify pair alignment'),/next sample 2/i);f.live.dispose();
});
test('Checkpoint non-prefix progress and retain both remaining directions',async()=>{
 const f=await partialPair32();await f.voice('Save partial pair alignment');
 assert.match(await f.voice('Resume pair alignment'),/sample 3.*remaining additions, 2/i);
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[5]);f.live.dispose();
});
test('Renew checks after a delayed successful update without treating it as an unexpected baseline',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 3 seconds');await f.voice('Plan pair alignment');f.time(7000);
 f.state.indicators.push('WMA 16');assert.match(await f.voice('Refresh source for pair alignment'),/observed 1 planned/i);
 f.set(2);await f.voice('Refresh source for pair alignment');await f.voice('Renew pair alignment');
 f.set(1);f.state.indicators.push('WMA 16');assert.match(await f.voice('Verify pair alignment'),/next sample 3/i);f.live.dispose();
});
test('A refreshed partial result can be completed without renewing twice',async()=>{
 const f=await trio32();f.set(2);await f.voice('Read verified pair 3 and 2 within 3 seconds');await f.voice('Plan pair alignment');f.time(7000);
 f.state.indicators.push('RSI 14');await f.voice('Refresh source for pair alignment');f.set(1);await f.voice('Refresh source for pair alignment');
 await f.voice('Renew pair alignment');f.set(2);f.state.indicators.push('RSI 14');
 await f.voice('Retry pair alignment');await f.voice('Apply chart setup');f.state.indicators.push('ATR 5');
 assert.match(await f.voice('Verify pair alignment'),/next sample 2/i);f.live.dispose();
});
const schedule32='Schedule pair alignment at 3 seconds per approval plus 1 second per addition';
async function urgency32(){
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 10 seconds');await f.voice('Plan pair alignment');return f;
}
test('Rescue an expiring pair by modeling the evidence refreshed after each verification',async()=>{
 const f=await urgency32();assert.match(await f.voice(schedule32),/3 then 2.*estimated 9 seconds.*margin 1 second.*gain 2 seconds/i);
 assert.match(await f.voice('Resume pair alignment'),/next sample 2/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Adopt the proposed order explicitly and invalidate approval of the previous target',async()=>{
 const f=await urgency32();await f.voice('Preview pair alignment');await f.voice(schedule32);await f.voice('Use schedule for pair alignment');
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);await f.voice('Open pair alignment');assert.equal(f.calls[0].market,'wtico');f.live.dispose();
});
test('Check feasibility again at adoption and retain the current order when time ran out',async()=>{
 const f=await urgency32();await f.voice(schedule32);f.time(5000);assert.match(await f.voice('Use schedule for pair alignment'),/shortfall 1 second/i);
 assert.match(await f.voice('Resume pair alignment'),/next sample 2/i);f.live.dispose();
});
test('Undo a visit reorder before any progress has been recorded',async()=>{
 const f=await urgency32();await f.voice(schedule32);await f.voice('Use schedule for pair alignment');
 assert.match(await f.voice('Undo schedule for pair alignment'),/restored.*sample 2/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
const rescue32='Rescue pair alignment at 1 second per check';
async function late32(){
 const f=await urgency32();f.time(5000);assert.match(await f.voice(schedule32),/no feasible order/i);return f;
}
test('Find the smallest refresh set and choose the largest remaining margin',async()=>{
 const f=await late32();assert.match(await f.voice(rescue32),/refresh samples 3\. then align 2 then 3/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Navigate to the rescue chart and refresh it early without changing the alignment order',async()=>{
 const f=await late32();await f.voice(rescue32);await f.voice('Open rescue for pair alignment');assert.equal(f.calls[0].market,'wtico');
 f.set(2);assert.match(await f.voice('Check rescue for pair alignment'),/refreshed sample 3/i);
 assert.match(await f.voice(rescue32),/no further checks needed.*2 then 3/i);await f.voice('Use schedule for pair alignment');
 assert.match(await f.voice('Resume pair alignment'),/next sample 2/i);f.live.dispose();
});
test('Reconsider an interrupted rescue instead of navigating to an outdated target',async()=>{
 const f=await late32();await f.voice(rescue32);f.time(9000);
 const result=await f.voice('Open rescue for pair alignment');assert.match(result,/route changed|no refresh sequence/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Credit the current check without adding a second travel delay and immediately recommend a feasible order',async()=>{
 const f=await late32();await f.voice(rescue32);f.set(2);f.time(9000);
 assert.match(await f.voice('Check rescue for pair alignment'),/refreshed sample 3.*no further checks needed.*2 then 3/i);
 assert.match(await f.voice('Use schedule for pair alignment'),/already fits best/i);f.live.dispose();
});
test('After a delayed arrival, propose the remaining source and allow a direct follow-up visit',async()=>{
 const f=await late32();await f.voice(rescue32);f.set(2);f.time(10000);
 assert.match(await f.voice('Check rescue for pair alignment'),/refreshed sample 3.*refresh samples 2/i);
 await f.voice('Open rescue for pair alignment');assert.equal(f.calls[0].market,'xag');f.live.dispose();
});
test('Tell an impossible approval window apart from an expired review budget',async()=>{
 const f=await urgency32();await f.voice('Schedule pair alignment at 12 seconds per approval plus 2 seconds per addition');
 assert.match(await f.voice(rescue32),/single approval needs 16 seconds.*10 second window/i);f.live.dispose();
 const g=await late32();g.time(114000);assert.match(await g.voice(rescue32),/review expires first/i);g.live.dispose();
});
test('Explain which source constrains each approval after the preceding refresh',async()=>{
 const f=await urgency32();await f.voice(schedule32);
 assert.match(await f.voice('Explain schedule for pair alignment'),/sample 3 finishes in 5 seconds, limited by sample 3.*sample 2 finishes in 9 seconds, limited by sample 2/i);f.live.dispose();
});
test('Simulate per-addition delays without altering the proposed order or saved timing',async()=>{
 const f=await urgency32();await f.voice(schedule32);assert.match(await f.voice('Test pair delay 1 second per addition'),/short by 2 seconds/i);
 assert.match(await f.voice('Use schedule for pair alignment'),/start with sample 3/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Calculate separate whole-second tolerances for approval overhead and each indicator',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 15 seconds');await f.voice('Plan pair alignment');await f.voice(schedule32);
 assert.match(await f.voice('Find limits for pair alignment'),/3 per approval or 2 per addition/i);f.live.dispose();
});
const travel32=schedule32+' and 2 seconds per switch';
test('Include page navigation only when switching markets and reconsider the first visit after a focus change',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 15 seconds');await f.voice('Plan pair alignment');
 assert.match(await f.voice(travel32),/2 then 3.*estimated 11 seconds.*travel, 2 seconds/i);
 f.set(2);assert.match(await f.voice('Use schedule for pair alignment'),/best order changed/i);
 assert.match(await f.voice(travel32),/3 then 2.*estimated 11 seconds/i);f.live.dispose();
});
test('An unrelated starting chart requires travel to both charts',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 20 seconds');await f.voice('Plan pair alignment');f.set(0);
 assert.match(await f.voice(travel32),/estimated 13 seconds.*travel, 4 seconds/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Distinguish simultaneous delays from independent tolerances',async()=>{
 const f=await trio32();await f.voice('Read verified pair 2 and 3 within 15 seconds');await f.voice('Plan pair alignment');await f.voice(schedule32);
 assert.match(await f.voice('Test combined pair delay 3 seconds per approval and 2 seconds per addition'),/each delay fits alone.*short by 6 seconds/i);
 assert.match(await f.voice('Use schedule for pair alignment'),/order updated/i);f.live.dispose();
});
async function measured32(){
 const f=await trio32();await f.voice('Learn pair pace');await f.voice('Read verified pair 2 and 3');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.time(10000);f.state.indicators.push('WMA 16');await f.voice('Verify pair alignment');
 await f.voice('Cancel pair alignment');return f;
}
test('Measure preview through complete pair verification only when enabled',async()=>{
 const f=await measured32();assert.match(await f.voice('Explain pair pace'),/median 7 seconds from 1 check/i);f.live.dispose();
});
test('Use matched workload measurements when travel is budgeted separately and clear them on request',async()=>{
 const f=await measured32();await f.voice('Read verified pair 1 and 2');await f.voice('Plan pair alignment');
 assert.match(await f.voice(travel32),/estimated 9 seconds.*measured times/i);
 await f.voice('Forget pair pace');assert.match(await f.voice('Explain pair pace'),/no fully timed/i);
 assert.match(await f.voice(travel32),/estimated 6 seconds/i);f.live.dispose();
});
test('Partial progress is excluded from learned full-approval timings',async()=>{
 const f=await trio32();f.set(2);await f.voice('Learn pair pace');await f.voice('Read verified pair 2 and 3');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.time(8000);f.state.indicators.push('ATR 5');await f.voice('Save partial pair alignment');
 assert.match(await f.voice('Explain pair pace'),/no fully timed/i);f.live.dispose();
});
test('Exclude a mid-preview interruption from learned approval time',async()=>{
 const f=await trio32();await f.voice('Learn pair pace');await f.voice('Read verified pair 2 and 3');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.time(5000);await f.voice('Pause pair pace');
 f.time(12000);await f.voice('Resume pair pace');f.time(14000);f.state.indicators.push('WMA 16');await f.voice('Verify pair alignment');
 assert.match(await f.voice('Explain pair pace'),/median 4 seconds/i);f.live.dispose();
});
test('Pausing does not extend the validity of a pending approval',async()=>{
 const f=await trio32();await f.voice('Learn pair pace');await f.voice('Read verified pair 2 and 3 within 3 seconds');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');await f.voice('Pause pair pace');f.time(6000);await f.voice('Resume pair pace');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Withdraw a bad timing and revoke a schedule derived from it without clearing the pair',async()=>{
 const f=await measured32();await f.voice('Read verified pair 1 and 2');await f.voice('Plan pair alignment');await f.voice(travel32);
 assert.match(await f.voice('Undo last pair pace'),/removed the latest 7 second/i);assert.match(await f.voice('Use schedule for pair alignment'),/estimate the pair schedule first/i);
 assert.match(await f.voice(travel32),/estimated 6 seconds/i);f.live.dispose();
});
async function finished32(third=false,budget="",wide=false,seconds=3,four=false){
 const f=await trio32(false,third,budget,wide,four);
 await f.voice('Read verified pair 2 and 3 within '+seconds+' seconds');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.state.indicators.push('WMA 16');
 await f.voice('Verify pair alignment');await f.voice('Open pair alignment');f.set(2);
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.state.indicators.push('ATR 5','RSI 14');
 assert.match(await f.voice('Verify pair alignment'),/both markets now share/i);return f;
}
test('Explain the verified cost and actual shared windows after both charts finish',async()=>{
 const f=await finished32();const result=await f.voice('Summarize pair alignment');
 assert.match(result,/3 verified additions/i);assert.match(result,/WMA 480 minutes/i);
 f.state.indicators.pop();assert.match(await f.voice('Summarize pair alignment'),/checks changed/i);f.live.dispose();
});
test('Approve completed comparison in selected order without adding studies again',async()=>{
 const f=await finished32();const n=f.calls.length;await f.voice('Preview result for pair alignment');assert.equal(f.calls.length,n);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.slice(n).map(c=>c.list),[[{k:'xag',tf:'30m'},{k:'wtico',tf:'1h'}]]);f.live.dispose();
});
test('Recheck completed alignment deadlines on comparison approval',async()=>{
 const f=await finished32();const n=f.calls.length;await f.voice('Preview result for pair alignment');f.time(6100);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);assert.match(await f.voice('Summarize pair alignment'),/expired/i);f.live.dispose();
});
test('Return to the starting chart after finishing a pair on a different market',async()=>{
 const f=await finished32();await f.voice('Return from pair alignment');assert.equal(f.calls.at(-1).market,'xag');f.live.dispose();
});
test('Recover an expired result starting with the visible panel and approve a fresh comparison',async()=>{
 const f=await finished32();f.time(7100);const n=f.calls.length;
 assert.match(await f.voice('Open stale result for pair alignment'),/this chart first, sample 3/i);assert.equal(f.calls.length,n);
 assert.match(await f.voice('Recheck result for pair alignment'),/still check 2/i);
 await f.voice('Open stale result for pair alignment');assert.equal(f.calls.at(-1).market,'xag');
 f.set(1);f.state.indicators.push('WMA 16');f.time(8200);
 assert.match(await f.voice('Recheck result for pair alignment'),/comparison ready/i);
 await f.voice('Preview result for pair alignment');await f.voice('Apply chart setup');
 assert.equal(f.calls.at(-1).do,'charts');assert.equal(f.calls.length,n+2);f.live.dispose();
});
test('Separate lost original and aligned studies from duplicate copies without changing the page',async()=>{
 const f=await finished32();const n=f.calls.length;f.state.indicators=['EMA 20','EMA 20','RSI 14'];
 assert.match(await f.voice('Audit result for pair alignment'),/originals, wma 8.*additions, atr 5.*copies, ema 20/i);
 assert.match(await f.voice('Recheck result for pair alignment'),/missing originals/i);
 assert.match(await f.voice('Preview result for pair alignment'),/checks changed/i);assert.equal(f.calls.length,n);f.live.dispose();
});
test('Rechecking a completed chart cancels earlier layout approval',async()=>{
 const f=await finished32();const n=f.calls.length;await f.voice('Preview result for pair alignment');f.time(3500);
 await f.voice('Recheck result for pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Calculate the exact third-market settings and prevent premature comparisons',async()=>{
 const f=await finished32();const n=f.calls.length;
 assert.match(await f.voice('Find third market for pair alignment'),/sample 1.*add wma 8/i);
 assert.match(await f.voice('Preview third market for pair alignment'),/still needs/i);assert.equal(f.calls.length,n);f.live.dispose();
});
test('Reserve the review budget when assessing a third market',async()=>{
 const f=await finished32(false,' with 3 additions');
 assert.match(await f.voice('Find third market for pair alignment'),/budget short by 1/i);f.live.dispose();
});
test('Compare a ready third market in the approved panel order',async()=>{
 const f=await finished32(true);const n=f.calls.length;await f.voice('Preview third market for pair alignment');assert.equal(f.calls.length,n);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','wtico','xau']);f.live.dispose();
});
test('Reject an expired third source even when the pair remains fresh',async()=>{
 const f=await finished32(true);f.time(5100);
 assert.match(await f.voice('Preview third market for pair alignment'),/recheck needed/i);f.live.dispose();
});
test('Open a compatible market and approve only the missing periods before showing all three',async()=>{
 const f=await finished32(false,' with 4 additions');await f.voice('Open third market for pair alignment');
 assert.equal(f.calls.at(-1).market,'xau');f.set(0);const n=f.calls.length;
 await f.voice('Prepare third market for pair alignment');assert.equal(f.calls.length,n);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>[c.list[0].t,c.list[0].n]),[['wma',8]]);
 assert.match(await f.voice('Verify third market for pair alignment'),/no progress/i);
 f.state.indicators.push('WMA 8');assert.match(await f.voice('Verify third market for pair alignment'),/three charts/i);
 await f.voice('Preview third market for pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list.length,3);f.live.dispose();
});
test('Withdraw third market approval while retaining the original pair',async()=>{
 const f=await finished32();f.set(0);const n=f.calls.length;await f.voice('Prepare third market for pair alignment');
 assert.match(await f.voice('Cancel third market for pair alignment'),/preparation cleared/i);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);assert.match(await f.voice('Summarize pair alignment'),/3 verified/i);f.live.dispose();
});
test('Block changed settings or expired evidence at third market approval',async()=>{
 for(const expire of [false,true]){
  const f=await finished32();f.set(0);const n=f.calls.length;await f.voice('Prepare third market for pair alignment');
  if(expire)f.time(5100);else f.state.indicators.push('EMA 99');
  await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
 }
});
async function interrupted32(limit=5){
 const f=await finished32('sparse',' with '+limit+' additions');f.set(0);
 await f.voice('Prepare third market for pair alignment');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(c=>c.do==='ind').slice(-2).map(c=>c.list[0].n).sort((a,b)=>a-b),[8,14]);
 f.state.indicators.push('WMA 8');return f;
}
test('Retry only the missing third-market indicator after partial application',async()=>{
 const f=await interrupted32();const n=f.calls.length;
 assert.match(await f.voice('Resume third market for pair alignment'),/1 of 2.*retry rsi 14/i);
 await f.voice('Retry third market for pair alignment');assert.equal(f.calls.length,n);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].n),[14]);
 f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify third market for pair alignment'),/2 additions recorded/i);
 await f.voice('Preview third market for pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).do,'charts');f.live.dispose();
});
test('Diagnose unexpected duplicates and lost originals without issuing a repair',async()=>{
 const f=await interrupted32();const n=f.calls.length;f.state.indicators.splice(1,1,'EMA 20');
 assert.match(await f.voice('Audit third market for pair alignment'),/originals, atr 5.*unexpected, ema 20.*pending, rsi 14/i);
 await f.voice('Retry third market for pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Return to the interrupted third chart without a new ranking or a stale retry',async()=>{
 const f=await interrupted32();await f.voice('Retry third market for pair alignment');f.set(1);f.state.indicators.push('WMA 16');
 const n=f.calls.length;await f.voice('Resume third market for pair alignment');assert.equal(f.calls.at(-1).market,'xau');
 f.set(0);f.state.indicators.push('WMA 8');await f.voice('Apply chart setup');assert.equal(f.calls.length,n+1);f.live.dispose();
});
test('Refuse retry approval after manual completion of the missing study',async()=>{
 const f=await interrupted32();const n=f.calls.length;await f.voice('Retry third market for pair alignment');f.state.indicators.push('RSI 14');
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Recover a stale partial chart and refresh both required sources before a targeted retry',async()=>{
 const f=await interrupted32();f.time(7100);
 assert.match(await f.voice('Diagnose third market for pair alignment'),/recheck samples 1, 2, 3/i);
 assert.match(await f.voice('Refresh third source for pair alignment'),/remaining sources, 2/i);
 await f.voice('Open third source for pair alignment');assert.equal(f.calls.at(-1).market,'xag');
 f.set(1);assert.match(await f.voice('Refresh third source for pair alignment'),/layout changed/i);
 f.state.indicators.push('WMA 16');await f.voice('Refresh third source for pair alignment');
 await f.voice('Open third source for pair alignment');assert.equal(f.calls.at(-1).market,'wtico');
 f.set(2);f.state.indicators.push('ATR 5','RSI 14');assert.match(await f.voice('Refresh third source for pair alignment'),/resume and verify/i);
 await f.voice('Resume third market for pair alignment');assert.equal(f.calls.at(-1).market,'xau');
 f.set(0);f.state.indicators.push('WMA 8');const n=f.calls.length;await f.voice('Retry third market for pair alignment');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].n),[14]);
 f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify third market for pair alignment'),/three charts/i);f.live.dispose();
});
test('Reject partial refresh with lost originals, duplicate studies or unknown additions',async()=>{
 const f=await interrupted32();f.time(6000);f.state.indicators.pop();f.state.indicators.pop();
 assert.match(await f.voice('Refresh third source for pair alignment'),/original indicator missing/i);
 f.state.indicators.push('ATR 5','WMA 8','WMA 8');assert.match(await f.voice('Refresh third source for pair alignment'),/unexpected settings/i);
 f.state.indicators.pop();f.state.indicators.push('EMA 10');assert.match(await f.voice('Refresh third source for pair alignment'),/unexpected settings/i);
 assert.match(await f.voice('Diagnose third market for pair alignment'),/recheck samples 1/i);f.live.dispose();
});
test('Identify the earliest expiry before leaving an interrupted comparison',async()=>{
 const f=await interrupted32();assert.match(await f.voice('Diagnose third market for pair alignment'),/current for 2 more seconds/i);f.live.dispose();
});
test('Account for the remaining studies before retaining independent third-market settings',async()=>{
 const f=await interrupted32();f.state.indicators.push('SMA 7');const n=f.calls.length;
 assert.match(await f.voice('Inspect third extras for pair alignment'),/sma 7.*6 free slots.*1/i);
 assert.match(await f.voice('Keep third extras for pair alignment'),/retaining sma 7/i);assert.equal(f.calls.length,n);
 await f.voice('Retry third market for pair alignment');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].n),[14]);
 f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify third market for pair alignment'),/2 additions recorded/i);
 assert.match(await f.voice('Find third market for pair alignment'),/extra durations retained, 1/i);f.live.dispose();
});
test('Undo retention after extras disappear and invalidate any outstanding preview',async()=>{
 const f=await interrupted32();const n=f.calls.length;f.state.indicators.push('SMA 7');
 await f.voice('Keep third extras for pair alignment');await f.voice('Retry third market for pair alignment');
 assert.match(await f.voice('Undo third extras for pair alignment'),/visible indicators unchanged/i);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);
 assert.match(await f.voice('Audit third market for pair alignment'),/unexpected, sma 7/i);
 f.state.indicators.pop();f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify third market for pair alignment'),/three charts/i);f.live.dispose();
});
test('Prevent retention of duplicates or extras that consume a required slot',async()=>{
 const f=await interrupted32();f.state.indicators.push('EMA 20');
 assert.match(await f.voice('Keep third extras for pair alignment'),/duplicate copies/i);f.state.indicators.pop();
 for(let i=1;i<=8;i++)f.state.indicators.push('SMA '+i);
 assert.match(await f.voice('Keep third extras for pair alignment'),/short by 1/i);f.live.dispose();
});
test('Require retained indicators to stay present through stale target renewal',async()=>{
 const f=await interrupted32();f.state.indicators.push('SMA 7');await f.voice('Keep third extras for pair alignment');
 f.time(6000);f.state.indicators.pop();assert.match(await f.voice('Refresh third source for pair alignment'),/retained setting missing/i);
 f.state.indicators.push('SMA 7');assert.match(await f.voice('Refresh third source for pair alignment'),/sample 1 checked/i);f.live.dispose();
});
test('Allow undo to unblock renewal when a retained study disappeared during a pause',async()=>{
 const f=await interrupted32();f.state.indicators.push('SMA 7');await f.voice('Keep third extras for pair alignment');
 f.time(6000);f.state.indicators.pop();await f.voice('Undo third extras for pair alignment');
 assert.match(await f.voice('Refresh third source for pair alignment'),/sample 1 checked/i);f.live.dispose();
});
test('Reserve the outstanding third market settings before offering repairs',async()=>{
 const f=await interrupted32();f.state.indicators.splice(1,1);const n=f.calls.length;
 assert.match(await f.voice('Cost third repair for pair alignment'),/short by 1/i);
 assert.match(await f.voice('Repair third market for pair alignment'),/short by 1/i);await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Combine baseline restoration with outstanding studies and count each distinct repair once',async()=>{
 const f=await interrupted32(6);f.state.indicators.splice(1,1);const n=f.calls.length;
 assert.match(await f.voice('Cost third repair for pair alignment'),/missing, 1.*planned, 1.*needed, 3/i);
 await f.voice('Repair third market for pair alignment');assert.equal(f.calls.length,n);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t),['atr','rsi']);
 f.state.indicators.push('ATR 5','RSI 14');assert.match(await f.voice('Verify third market for pair alignment'),/baseline repairs counted, 1/i);f.live.dispose();
});
test('Restore only the baseline then preview the remaining study separately',async()=>{
 const f=await interrupted32(6);f.state.indicators.splice(1,1);const n=f.calls.length;
 await f.voice('Restore third baseline for pair alignment');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t),['atr']);
 f.state.indicators.push('ATR 5');await f.voice('Retry third market for pair alignment');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t),['atr','rsi']);
 f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify third market for pair alignment'),/baseline repairs counted, 1/i);f.live.dispose();
});
test('Invalidate combined repair approval when the baseline changes',async()=>{
 const f=await interrupted32(6);f.state.indicators.splice(1,1);const n=f.calls.length;
 await f.voice('Repair third market for pair alignment');f.state.indicators.push('ATR 5');
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Save only observed third-market progress, then replan against the remaining budget',async()=>{
 const f=await interrupted32();assert.match(await f.voice('Save partial third market for pair alignment'),/saved 1 addition.*remaining, 1/i);
 const n=f.calls.length;await f.voice('Prepare third market for pair alignment');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t),['rsi']);
 f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify third market for pair alignment'),/three charts/i);f.live.dispose();
});
test('Keep the pending job when no clean partial checkpoint exists',async()=>{
 const f=await interrupted32();f.state.indicators.pop();
 assert.match(await f.voice('Save partial third market for pair alignment'),/nothing saved/i);
 f.state.indicators.push('WMA 8','EMA 18');assert.match(await f.voice('Save partial third market for pair alignment'),/unexpected, ema 18/i);
 f.state.indicators.pop();f.state.indicators.push('RSI 14');assert.match(await f.voice('Save partial third market for pair alignment'),/verify the full/i);f.live.dispose();
});
test('Cover eight missing periods in separately approved stages without duplicate indicators',async()=>{
 const f=await finished32('sparse',' with 11 additions',true);f.set(0);const n=f.calls.length;
 await f.voice('Prepare third market for pair alignment');await f.voice('Apply chart setup');
 const added=()=>f.calls.slice(n).filter(c=>c.do==='ind').map(c=>c.list[0].t+' '+c.list[0].n);
 assert.equal(added().length,7);f.state.indicators.push(...added());
 assert.match(await f.voice('Resume third market for pair alignment'),/7 of 8/i);
 await f.voice('Retry third market for pair alignment');assert.equal(added().length,7);await f.voice('Apply chart setup');
 assert.equal(new Set(added()).size,8);f.state.indicators.push(added().at(-1));
 assert.match(await f.voice('Verify third market for pair alignment'),/8 additions recorded/i);f.live.dispose();
});
const estimateThird32='Estimate third market at 1 second per approval plus 1 second per addition and 1 second per switch';
test('Separate switching time from study work and re-evaluate slack when focus changes',async()=>{
 const f=await finished32();const n=f.calls.length;
 assert.match(await f.voice(estimateThird32),/estimated 3 seconds.*sample 1.*short by 1 second.*already on the target/i);
 f.set(0);assert.match(await f.voice('Find third market for pair alignment'),/estimated 2 seconds.*margin 0/i);
 f.time(3500);assert.match(await f.voice('Find third market for pair alignment'),/short by 0.5 seconds/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Estimate every approval for a wide third market, including the last partial group',async()=>{
 const f=await finished32('sparse',' with 11 additions',true);
 assert.match(await f.voice(estimateThird32),/estimated 11 seconds across 2 study approvals.*short by 9/i);f.live.dispose();
});
test('Use matched pair measurements for third chart forecasts and forget them immediately',async()=>{
 const f=await trio32();await f.voice('Learn pair pace');await f.voice('Read verified pair 2 and 3');await f.voice('Plan pair alignment');
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.time(7000);f.state.indicators.push('WMA 16');
 await f.voice('Verify pair alignment');await f.voice('Open pair alignment');f.set(2);
 await f.voice('Preview pair alignment');await f.voice('Apply chart setup');f.state.indicators.push('ATR 5','RSI 14');
 await f.voice('Verify pair alignment');assert.match(await f.voice(estimateThird32),/estimated 5 seconds.*measured/i);
 await f.voice('Forget pair pace');assert.match(await f.voice('Find third market for pair alignment'),/estimated 3 seconds/i);f.live.dispose();
});
const routeThird32='Plan third route at 1 second per check';
test('Plan and walk the shortest viable refresh order before the third setup',async()=>{
 const f=await finished32(false,'',false,12);f.time(13000);const n=f.calls.length;
 await f.voice(estimateThird32);assert.match(await f.voice(routeThird32),/check samples 3 then 2 then 1.*finish in 7 seconds/i);
 assert.equal(f.calls.length,n);f.time(14000);await f.voice('Check third route for pair alignment');
 await f.voice('Open third route for pair alignment');assert.equal(f.calls.at(-1).market,'xag');
 f.time(16000);f.set(1);f.state.indicators.push('WMA 16');await f.voice('Check third route for pair alignment');
 await f.voice('Open third route for pair alignment');assert.equal(f.calls.at(-1).market,'xau');
 f.time(18000);f.set(0);assert.match(await f.voice('Check third route for pair alignment'),/route checked/i);
 assert.match(await f.voice('Find third market for pair alignment'),/margin 6 seconds/i);f.live.dispose();
});
test('Distinguish impossible recovery from a route needing no refresh',async()=>{
 const f=await finished32();await f.voice(estimateThird32);assert.match(await f.voice(routeThird32),/best shortfall/i);
 f.set(0);assert.match(await f.voice(routeThird32),/no refresh needed/i);f.live.dispose();
});
test('Stop the saved refresh route if a source loses an original study',async()=>{
 const f=await finished32(false,'',false,12);f.time(13000);await f.voice(estimateThird32);await f.voice(routeThird32);
 f.state.indicators.pop();assert.match(await f.voice('Check third route for pair alignment'),/sources changed/i);f.live.dispose();
});
async function plannedThird32(){
 const f=await finished32(false,'',false,12);f.time(13000);await f.voice(estimateThird32);await f.voice(routeThird32);return f;
}
test('Compare and explicitly reorder the refresh route after moving to a different source',async()=>{
 const f=await plannedThird32();const n=f.calls.length;f.set(1);f.state.indicators.push('WMA 16');f.time(16000);
 assert.match(await f.voice('Review third route for pair alignment'),/3 then 2 then 1.*suggested checks, 2 then 3 then 1.*unchanged/i);
 assert.match(await f.voice('Replan third route for pair alignment'),/updated checks, 2 then 3 then 1/i);
 assert.equal(f.calls.length,n);assert.match(await f.voice('Check third route for pair alignment'),/next sample 3/i);f.live.dispose();
});
test('After a long interruption reinsert an expired completed check instead of trusting the old route',async()=>{
 const f=await plannedThird32();await f.voice('Check third route for pair alignment');f.time(28000);
 assert.match(await f.voice('Review third route for pair alignment'),/short by.*suggested checks, 3 then 2 then 1/i);
 assert.match(await f.voice('Replan third route for pair alignment'),/updated checks, 3 then 2 then 1/i);f.live.dispose();
});
test('Clear just the remaining route and keep the refreshed source',async()=>{
 const f=await plannedThird32();const n=f.calls.length;await f.voice('Check third route for pair alignment');
 await f.voice('Cancel third route for pair alignment');assert.match(await f.voice('Open third route for pair alignment'),/plan a new/i);
 assert.equal(f.calls.length,n);assert.match(await f.voice('Summarize pair alignment'),/3 verified additions/i);f.live.dispose();
});
test('Explain the cost and change of limiting evidence compared with immediate setup',async()=>{
 const f=await plannedThird32();assert.match(await f.voice('Explain third route for pair alignment'),/without visits, sample 1 gives minus 2.*checks add 4.*limited by sample 3, margin 6/i);f.live.dispose();
});
test('Undo a feasible visit reorder without moving the page',async()=>{
 const f=await plannedThird32();const n=f.calls.length;f.set(1);f.state.indicators.push('WMA 16');
 await f.voice('Replan third route for pair alignment');
 assert.match(await f.voice('Undo third route change for pair alignment'),/restored checks, 3 then 2 then 1/i);
 assert.equal(f.calls.length,n);await f.voice('Open third route for pair alignment');assert.equal(f.calls.at(-1).market,'wtico');f.live.dispose();
});
test('Reject undo when earlier checks would expire before the original route finishes',async()=>{
 const f=await plannedThird32();await f.voice('Check third route for pair alignment');f.time(28000);
 await f.voice('Replan third route for pair alignment');assert.match(await f.voice('Undo third route change for pair alignment'),/would miss sample 3/i);f.live.dispose();
});
test('Warn proactively when an interruption exhausts slack and offer a viable refresh',async()=>{
 const f=await plannedThird32();await f.voice('Check third route for pair alignment');f.time(28000);f.set(1);f.state.indicators.push('WMA 16');
 assert.match(await f.voice('Check third route for pair alignment'),/expected to miss sample 3.*replan to check 3 then 1/i);f.live.dispose();
});
test('Compare verified candidates and explicitly choose a more expensive third market',async()=>{
 const f=await finished32(false,'',false,12,true);
 const comparison=await f.voice('Compare third market for pair alignment');
 assert.match(comparison,/sample 1, 1 addition/i);assert.match(comparison,/sample 4, 0 additions/i);
 assert.match(await f.voice('Choose third market sample 1'),/selected sample 1/i);
 await f.voice('Open third market for pair alignment');assert.equal(f.calls.at(-1).market,'xau');f.live.dispose();
});
test('Revoke a queued third panel when selection changes and restore ranking on request',async()=>{
 const f=await finished32(false,'',false,12,true);const n=f.calls.length;
 await f.voice('Preview third market for pair alignment');await f.voice('Choose third market sample 1');await f.voice('Apply chart setup');
 assert.equal(f.calls.length,n);await f.voice('Reset third market for pair alignment');
 await f.voice('Preview third market for pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list.at(-1).k,'eurusd');f.live.dispose();
});
test('Do not substitute another market when a selected sample expires',async()=>{
 const f=await finished32(false,'',false,12,true);await f.voice('Choose third market sample 1');f.time(15000);
 assert.match(await f.voice('Open third market for pair alignment'),/recheck needed/i);
 assert.match(await f.voice('Choose third market sample 3'),/outside this pair/i);f.live.dispose();
});
const compareRoutes32='Compare third routes at 1 second per check';
test('Jointly compare refresh travel and missing studies without overriding a chosen market',async()=>{
 const f=await finished32(false,'',false,12,true);const n=f.calls.length;
 await f.voice('Choose third market sample 1');await f.voice(estimateThird32);
 assert.match(await f.voice(compareRoutes32),/sample 1, 3 seconds.*sample 4, 1 second.*fastest study setup, sample 4/i);
 assert.match(await f.voice('Find third market for pair alignment'),/selected third market, sample 1/i);
 assert.match(await f.voice('Use fastest third market for pair alignment'),/selected sample 4/i);
 assert.equal(f.calls.length,n);await f.voice('Open third market for pair alignment');assert.equal(f.calls.at(-1).market,'eurusd');f.live.dispose();
});
test('Recompute the fastest setup after focus changes and reject a stale recommendation',async()=>{
 const f=await finished32(false,'',false,12,true);
 await f.voice(estimateThird32.replace('1 second per switch','5 seconds per switch'));await f.voice(compareRoutes32);f.set(0);
 assert.match(await f.voice('Use fastest third market for pair alignment'),/recommendation changed/i);f.live.dispose();
});
test('Restore a previous explicit third panel after adopting a timed choice',async()=>{
 const f=await finished32(false,'',false,12,true);await f.voice('Choose third market sample 1');await f.voice(estimateThird32);
 await f.voice(compareRoutes32);await f.voice('Use fastest third market for pair alignment');await f.voice('Preview third market for pair alignment');
 const n=f.calls.length;assert.match(await f.voice('Undo chosen third market for pair alignment'),/restored sample 1/i);
 await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Adopt a timed selection with a multi-stop route while keeping navigation explicit',async()=>{
 const f=await finished32(false,'',false,12);f.time(13000);const n=f.calls.length;
 await f.voice(estimateThird32);await f.voice(compareRoutes32);
 assert.match(await f.voice('Use fastest third market for pair alignment'),/check samples 3 then 2 then 1/i);
 assert.equal(f.calls.length,n);assert.match(await f.voice('Check third route for pair alignment'),/next sample 2/i);f.live.dispose();
});
test('Keep the original finish deadline when a recommendation waits for approval',async()=>{
 const f=await finished32(false,'',false,12,true);const n=f.calls.length;await f.voice(estimateThird32);
 assert.match(await f.voice(compareRoutes32+' within 2 seconds'),/sample 1, short by 1 second at requested finish.*sample 4, 1 second/i);
 f.time(5500);assert.match(await f.voice('Use fastest third market for pair alignment'),/requested finish.*no feasible timed choice/i);
 assert.equal(f.calls.length,n);f.live.dispose();
});
test('Reserve evidence freshness even when the direct setup would otherwise fit',async()=>{
 const f=await finished32();f.set(0);await f.voice(estimateThird32);
 assert.match(await f.voice(compareRoutes32+' with 2 seconds spare'),/short by 2 seconds at reserved time before sample 1/i);
 assert.match(await f.voice(compareRoutes32),/fastest study setup, sample 1/i);f.live.dispose();
});
test('Enforce both reserve and finish constraints through a late route check',async()=>{
 const f=await finished32(false,'',false,12);f.time(13000);await f.voice(estimateThird32);
 assert.match(await f.voice(compareRoutes32+' within 8 seconds with 4 seconds spare'),/finish within 8 seconds.*reserve 4 seconds/i);
 await f.voice('Use fastest third market for pair alignment');f.time(16000);
 assert.match(await f.voice('Check third route for pair alignment'),/expected to miss requested finish.*no feasible order/i);f.live.dispose();
});
async function adopted32(){
 const f=await finished32('sparse','',false,12);await f.voice(estimateThird32);
 await f.voice(compareRoutes32+' within 5 seconds with 1 second spare');
 assert.match(await f.voice('Use fastest third market for pair alignment'),/selected sample 1/i);return f;
}
test('Remember the adopted finish even when the direct route needed no visits',async()=>{
 const f=await adopted32();f.time(6000);
 assert.match(await f.voice('Find third market for pair alignment'),/requested finish.*short by 2/i);
 assert.match(await f.voice(routeThird32),/best shortfall 2/i);await f.voice('Reset third market for pair alignment');
 assert.match(await f.voice('Find third market for pair alignment'),/margin 4/i);f.live.dispose();
});
test('Re-estimate the remaining work from the visible third-chart progress',async()=>{
 const f=await adopted32();f.set(0);await f.voice('Prepare third market for pair alignment');await f.voice('Apply chart setup');
 f.state.indicators.push('WMA 8');f.time(7000);assert.match(await f.voice('Resume third market for pair alignment'),/estimated 1 second past requested finish/i);f.live.dispose();
});
test('Report a missed finish while retaining the verified result',async()=>{
 const f=await adopted32();f.set(0);await f.voice('Prepare third market for pair alignment');await f.voice('Apply chart setup');
 f.state.indicators.push('WMA 8','RSI 14');f.time(9500);
 assert.match(await f.voice('Verify third market for pair alignment'),/three charts.*verified 1.5 seconds past requested finish/i);
 await f.voice('Preview third market for pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).do,'charts');f.live.dispose();
});
test('Summarize shared and extra durations and count progress across a saved stage',async()=>{
 const f=await interrupted32();await f.voice('Save partial third market for pair alignment');await f.voice('Prepare third market for pair alignment');
 f.state.indicators.push('RSI 14','SMA 7');await f.voice('Keep third extras for pair alignment');await f.voice('Verify third market for pair alignment');
 assert.match(await f.voice('Summarize third market for pair alignment'),/shared durations, 4.*sma 420 minutes.*counted for these charts, 5/i);f.live.dispose();
});
test('Diagnose the two outstanding charts together before a four-market layout',async()=>{
 const f=await finished32(false,' with 3 additions',false,12,true);const n=f.calls.length;
 assert.match(await f.voice('Check fourth market for pair alignment'),/sample 1.*combined addition budget short by 1/i);
 await f.voice('Preview fourth market for pair alignment');await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
test('Open a four-panel comparison with the chosen third market in its requested position',async()=>{
 const f=await finished32(true,'',false,12,true);const n=f.calls.length;await f.voice('Choose third market sample 4');
 assert.match(await f.voice('Check fourth market for pair alignment'),/four panels ready.*2, 3, 4, 1/i);
 await f.voice('Preview fourth market for pair alignment');assert.equal(f.calls.length,n);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.at(-1).list.map(x=>x.k),['xag','wtico','eurusd','xau']);f.live.dispose();
});
test('Reject a four-panel approval when only the last panel has expired',async()=>{
 const f=await finished32(true,'',false,12,true);const n=f.calls.length;await f.voice('Preview fourth market for pair alignment');
 f.time(15000);await f.voice('Apply chart setup');assert.equal(f.calls.length,n);f.live.dispose();
});
