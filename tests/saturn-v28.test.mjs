import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk28(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks28,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
const Tasks28=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid28(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk28(false,{ask:async (q,check)=>{const steps=Tasks28.plan(q),r=await (check?Tasks28.runVoicePreview(steps,env,check):Tasks28.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
const duration28=async(indicators,frame='15m')=>{
 const state={ready:true,market:'silver',frame,indicators};
 const f=await grid28(['Add RSI 14','Save voice study goal','Discard voice setup','Start voice setup for current chart'],{chartState:()=>state});
 return {...f,state};
};
test('Distinguish visible periods from equal nominal durations and queued studies',async()=>{
 const f=await duration28(['EMA 20']);await f.voice('Add RSI 56');
 assert.match(await f.voice('Audit duration goal'),/ema 20 needs 80 bars, missing.*rsi 14 needs 56 bars, queued/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Compare both closest visible periods in a tie with signed minute differences',async()=>{
 const f=await duration28(['EMA 79','EMA 81','EMA 20']);
 const result=await f.voice('Inspect duration goal');assert.match(result,/ema 79 is 15 minutes shorter.*ema 81 is 15 minutes longer.*rsi 56 has no visible/i);
 assert.doesNotMatch(result,/ema 20/i);f.live.dispose();
});
test('Block partial duration edits and show compatible intervals',async()=>{
 const f=await duration28([],'4h');assert.match(await f.voice('Reconcile duration goal'),/rsi 14 needs fractional bars.*5 minutes.*1 hour/i);
 assert.match(await f.voice('Read voice setup'),/^show silver 4 hours\. No changes applied\.$/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Replace queued duplicates with missing durations and undo while preserving other edits',async()=>{
 const f=await duration28(['EMA 80']);await f.voice('Add EMA 80');await f.voice('Add SMA 10');await f.voice('Reconcile duration goal');
 assert.match(await f.voice('Read voice setup'),/sma 10.*rsi 56/i);await f.voice('Undo voice edit');assert.match(await f.voice('Read voice setup'),/ema 80.*sma 10/i);f.live.dispose();
});
test('Apply only converted missing indicators and block stale or untrusted chart state',async()=>{
 for(const mode of ['valid','stale','unknown']){
  const f=await duration28(['EMA 80']);if(mode==='unknown')f.state.indicators.push('private text');
  const reply=await f.voice('Preview duration goal');assert.doesNotMatch(reply,/private text/i);assert.deepEqual(f.calls,[]);
  if(mode==='unknown')assert.deepEqual(f.asked,[]);
  else{
   if(mode==='stale')f.state.indicators.push('RSI 56');
   await f.voice('Apply chart setup');
   if(mode==='valid')assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[56]);
   else assert.deepEqual(f.calls,[]);
  }
  f.live.dispose();
 }
});
const pair28=async indicators=>grid28(['Add EMA 22','Save voice study goal','Discard voice setup','Start voice setup for current chart'],{chartState:()=>({ready:true,market:'silver',frame:'1h',indicators})});
test('Allocate distinct visible studies globally even when the first goal has a nearer alternative',async()=>{
 const f=await pair28(['EMA 21','EMA 18']);
 assert.match(await f.voice('Match duration goal within 120 minutes'),/0 uncovered.*180 minutes.*ema 20.*ema 18.*ema 22.*ema 21/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Find minimum feasible tolerance with exact indicator matches reserved',async()=>{
 const f=await pair28(['EMA 20','EMA 19']);assert.match(await f.voice('Minimum duration tolerance'),/180 minutes/);
 assert.match(await f.voice('Match duration goal within 120 minutes'),/1 exact.*1 uncovered/);f.live.dispose();
});
test('Distinguish missing family capacity from an insufficient time allowance',async()=>{
 const f=await duration28(['EMA 80','EMA 56']);assert.match(await f.voice('Minimum duration tolerance'),/At least 1 additional/i);f.live.dispose();
});
test('Detect equally good assignments with different uncovered studies and suppress arbitrary preview',async()=>{
 const f=await pair28(['EMA 21']);assert.match(await f.voice('Match duration goal within 60 minutes'),/ema 21 or uncovered.*ema 21 or uncovered/i);
 assert.match(await f.voice('Preview duration goal within 60 minutes'),/Tied assignments/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Preview uncovered durations only and keep exact goal intact after approval',async()=>{
 const f=await duration28(['EMA 79']);await f.voice('Preview duration goal within 15 minutes');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[56]);
 assert.match(await f.voice('Review voice study goal'),/ema 20.*rsi 14/i);f.live.dispose();
});
test('Find minimum tolerance under an explicit addition budget',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);assert.match(await f.voice('Minimum duration tolerance with 1 addition'),/60 minutes.*1 addition/);f.live.dispose();
});
test('Enumerate nondominated addition counts and duration tolerances',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);assert.match(await f.voice('Compare duration budgets'),/2 additions at 0 minutes.*1 addition at 60 minutes.*0 additions at 120 minutes/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Avoid proposing impossible exact additions on a coarse interval',async()=>{
 const f=await duration28(['EMA 5'],'4h');assert.match(await f.voice('Minimum duration tolerance with 1 addition'),/Cannot add or cover rsi 14/i);f.live.dispose();
});
test('Resolve a tied assignment by keeping one original goal exact through approval',async()=>{
 const f=await pair28(['EMA 21']);await f.voice('Preview duration goal within 60 minutes keeping EMA 22 exact');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[22]);f.live.dispose();
});
test('Interpret a protected period on the saved interval and convert it on the active chart',async()=>{
 const f=await duration28(['EMA 79','RSI 56']);assert.match(await f.voice('Preview duration goal within 15 minutes keeping EMA 80 exact'),/original saved goal/i);assert.deepEqual(f.asked,[]);
 await f.voice('Preview duration goal within 15 minutes keeping EMA 20 exact');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[80]);f.live.dispose();
});
test('Reserve a shared candidate for the only goal that cannot be added exactly',async()=>{
 const f=await grid28(['Add EMA 29','Save voice study goal','Discard voice setup','Start voice setup for current chart'],{chartState:()=>({ready:true,market:'silver',frame:'4h',indicators:['EMA 6']})});
 assert.match(await f.voice('Minimum duration tolerance with 1 addition'),/300 minutes/);
 await f.voice('Preview duration goal within 300 minutes');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[5]);f.live.dispose();
});
const cap28='Plan duration budget with 1 addition within 60 minutes';
test('Solve two hard limits and use the least possible maximum deviation through approval',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);assert.match(await f.voice(cap28),/Maximum deviation 60 minutes.*Add ema 22/i);
 assert.deepEqual(f.asked,[]);await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[22]);f.live.dispose();
});
test('Offer both minimal independent relaxations without staging a failed replacement',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice(cap28);assert.match(await f.voice(cap28.replace('60','30')),/at least 60 minutes.*allow 2 additions/i);
 assert.match(await f.voice('Preview duration budget'),/Recalculate/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Quantify marginal benefit and cost of a different addition count',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice(cap28);assert.match(await f.voice('Explain duration budget'),/slot saves 60 minutes.*Fewer additions require 120 minutes/);f.live.dispose();
});
test('Name ambiguous goals and allocate a limited slot to the explicitly protected one',async()=>{
 const f=await pair28(['EMA 21']);assert.match(await f.voice(cap28),/ema 20 or ema 22/i);
 assert.match(await f.voice(cap28+' keeping EMA 20 exact'),/Add ema 20/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reject previews after changed chart evidence or draft edits and accept reordered evidence',async()=>{
 const f=await duration28(['EMA 79','SMA 1']);await f.voice(cap28);f.state.indicators.reverse();
 assert.match(await f.voice('Review duration budget'),/Add rsi 56/i);f.state.indicators.push('RSI 56');
 assert.match(await f.voice('Preview duration budget'),/Recalculate/);await f.voice(cap28);await f.voice('Add ATR 14');
 assert.match(await f.voice('Preview duration budget'),/Recalculate/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Recover from a minute conflict while keeping the addition cap and preview through approval',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice(cap28.replace('60','30'));
 assert.match(await f.voice('Set tolerance to 60 minutes'),/Add ema 22/i);await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[22]);f.live.dispose();
});
test('Resolve a tie then protect two original requirements while changing only capacity',async()=>{
 const f=await pair28(['EMA 21']);await f.voice(cap28);assert.match(await f.voice('Keep EMA 22 exact'),/Add ema 22/i);
 assert.match(await f.voice('Keep EMA 20 exact'),/Minimum additions, 2/);
 assert.match(await f.voice('Set capacity to 2 additions'),/Add ema 22, ema 20/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Release a selected protection while preserving the others and inspect unresolved constraints',async()=>{
 const f=await pair28(['EMA 21']);await f.voice(cap28+' keeping EMA 20 exact');await f.voice('Keep EMA 22 exact');
 assert.match(await f.voice('Review budget constraints'),/cap 1.*60 minutes.*ema 20, ema 22/i);
 assert.match(await f.voice('Release EMA 20'),/Add ema 22/i);f.live.dispose();
});
test('Undo through infeasible constraints and reject reuse after chart evidence changes',async()=>{
 const f=await duration28(['EMA 79']);await f.voice(cap28);await f.voice('Set capacity to 0 additions');
 assert.match(await f.voice('Undo budget change'),/Add rsi 56/i);f.state.indicators.push('EMA 80');
 assert.match(await f.voice('Set capacity to 2 additions'),/Recalculate/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Invalid replacement budget cannot leave an earlier preview actionable',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice(cap28);
 assert.match(await f.voice('Plan duration budget with 9 additions within 15 minutes'),/cleared/);
 await f.voice('Preview duration budget');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explain the visible changes that gained and lost exact requirements',async()=>{
 const f=await duration28(['EMA 80','RSI 55']);await f.voice(cap28);f.state.indicators=['EMA 79','RSI 56'];
 assert.match(await f.voice('Check budget changes'),/Exact requirements gained, rsi 56.*lost, ema 80/i);
 await f.voice('Preview duration budget');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Refresh pinned constraints after a chart edit and apply only the new gap',async()=>{
 const f=await duration28(['EMA 80']);await f.voice(cap28+' keeping EMA 20 exact');f.state.indicators=['EMA 79','RSI 56'];
 assert.match(await f.voice('Refresh duration budget'),/Newly proposed, ema 80.*No longer proposed, rsi 56/i);
 await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[80]);f.live.dispose();
});
test('Resume a blocked plan when missing chart evidence becomes available without importing draft changes',async()=>{
 const f=await duration28([]);assert.match(await f.voice(cap28),/Limits conflict/);f.state.indicators.push('EMA 80');
 assert.match(await f.voice('Refresh duration budget'),/Add rsi 56/i);await f.voice('Add SMA 10');
 assert.match(await f.voice('Refresh duration budget'),/draft or goal changed/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explain the actual assignment with direction and alternative visible matches',async()=>{
 const f=await duration28(['EMA 79','EMA 81']);await f.voice(cap28);
 assert.match(await f.voice('Inspect budget matches'),/ema 20 can use ema 79 at 15 minutes shorter or ema 81 at 15 minutes longer.*rsi 14 needs new rsi 56/i);f.live.dispose();
});
test('Simulate each visible indicator loss without modifying any chart',async()=>{
 const f=await duration28(['EMA 80','SMA 20']);await f.voice(cap28);
 assert.match(await f.voice('Check budget resilience'),/breaks the limits, ema 80.*within limits, none/i);
 await f.voice('Set capacity to 2 additions');assert.match(await f.voice('Check budget resilience'),/breaks the limits, none.*within limits, ema 80/i);
 assert.deepEqual(f.asked,[]);assert.deepEqual(f.calls,[]);f.live.dispose();
});
const locked28=async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice('Plan duration budget with 1 addition within 120 minutes keeping EMA 20 exact');await f.voice('Keep EMA 22 exact');return f;
};
test('Find all least disruptive repairs and rank by maximum deviation',async()=>{
 const f=await locked28();assert.match(await f.voice('Find budget repairs'),/2 minimal options.*Release count 1.*none.*60 minutes/i);
 assert.match(await f.voice('Read budget repair 1'),/release ema 20.*protected, ema 22.*60 minutes/i);
 assert.match(await f.voice('Read budget repair 2'),/release ema 22.*120 minutes/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Exclude a nonnegotiable protection and identify unavoidable releases',async()=>{
 const f=await locked28();assert.match(await f.voice('Find budget repairs preserving EMA 20'),/1 minimal options.*every option, ema 22/i);
 await f.voice('Choose budget repair 1');assert.match(await f.voice('Review budget constraints'),/protected, ema 20\./i);f.live.dispose();
});
test('Undo a multi-release repair in one step and invalidate the old menu',async()=>{
 const f=await locked28();await f.voice('Set capacity to 0 additions');assert.match(await f.voice('Find budget repairs'),/Release count 2/i);
 assert.match(await f.voice('Choose budget repair 1'),/Add nothing/i);await f.voice('Undo budget change');
 assert.match(await f.voice('Review budget constraints'),/protected, ema 20, ema 22/i);assert.match(await f.voice('Choose budget repair 1'),/Find repairs first/);f.live.dispose();
});
test('Execute a selected repair only after separate preview and approval',async()=>{
 const f=await locked28();await f.voice('Find budget repairs');await f.voice('Choose budget repair 1');assert.deepEqual(f.asked,[]);
 await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[22]);f.live.dispose();
});
test('Identify irreparable limits and refuse stale repair choices',async()=>{
 const f=await duration28(['EMA 79','RSI 55']);await f.voice(cap28+' keeping EMA 20 exact');await f.voice('Keep RSI 14 exact');await f.voice('Find budget repairs');
 f.state.indicators=[];assert.match(await f.voice('Choose budget repair 1'),/Recalculate/);await f.voice('Refresh duration budget');
 assert.match(await f.voice('Find budget repairs'),/cannot meet both limits/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
async function nextRepair28(f,market='silver',frame='1h'){
 const state={ready:true,market,frame,indicators:frame==='1h'?['EMA 19','EMA 24']:['EMA 76','EMA 96']};
 Object.assign(f.state,state);
 for(const q of ['Discard voice setup','Start voice setup for current chart','Plan duration budget with 1 addition within 120 minutes keeping EMA 20 exact','Keep EMA 22 exact'])await f.voice(q);
 return f.voice('Find budget repairs');
}
async function memory28(){
 const state={ready:true,market:'silver',frame:'1h',indicators:[]};
 const f=await grid28(['Add EMA 22','Save voice study goal'],{chartState:()=>state});f.state=state;
 for(let i=0;i<2;i++){await nextRepair28(f);await f.voice('Remember repair 2 over 1');}
 return f;
}
test('Record only explicit pairwise repair choices once per draft without staging changes',async()=>{
 const f=await locked28();await f.voice('Find budget repairs');await f.voice('Remember repair 2 over 1');await f.voice('Remember repair 1 over 2');
 assert.match(await f.voice('Review repair priorities'),/1 choice.*ema 1320 minutes before ema 1200/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Recommend a consistent preference across equivalent chart intervals, with no automatic choice',async()=>{
 const f=await memory28();assert.match(await nextRepair28(f,'silver','15m'),/favor option 2.*ema 20.*120 minutes/i);
 await f.voice('Preview duration budget');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Keep recommendations market specific and withdraw them after undo',async()=>{
 const f=await memory28();assert.doesNotMatch(await nextRepair28(f,'gold'),/favor option/);
 await nextRepair28(f);assert.match(await f.voice('Recommend budget repair'),/favor option 2/);await f.voice('Undo repair priority');
 assert.match(await f.voice('Recommend budget repair'),/No clear preference/);f.live.dispose();
});
test('Forget explicit priorities without losing the current repair choices',async()=>{
 const f=await memory28();await nextRepair28(f);await f.voice('Forget repair priorities');
 assert.match(await f.voice('Review repair priorities'),/No repair choices/);assert.match(await f.voice('Read budget repair 2'),/Release ema 22/i);f.live.dispose();
});
test('A contrary choice removes a two-vote lead on subsequent drafts',async()=>{
 const f=await memory28();await nextRepair28(f);await f.voice('Remember repair 1 over 2');
 assert.doesNotMatch(await nextRepair28(f),/favor option/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Compare option-specific tradeoffs in the requested order',async()=>{
 const f=await locked28();await f.voice('Find budget repairs');
 assert.match(await f.voice('Compare budget repairs 2 and 1'),/keeps ema 20 instead of ema 22.*60 more minutes.*same additions/i);
 assert.match(await f.voice('Compare budget repairs 1 and 2'),/60 fewer minutes/);f.live.dispose();
});
test('Compute extra capacity required to avoid relaxing any protections',async()=>{
 const f=await locked28();assert.match(await f.voice('Cost of keeping protections'),/2 slots, 1 beyond the cap.*ema 20, ema 22/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Warn proactively when a learned preference increases deviation and explain supporting margin',async()=>{
 const f=await memory28();assert.match(await nextRepair28(f),/costs 60 extra minutes/);
 assert.match(await f.voice('Why this budget repair'),/vote lead 2 across 2.*option 2/i);f.live.dispose();
});
test('Differentiate insufficient history from conflicting choices before selecting an option',async()=>{
 const f=await memory28();await nextRepair28(f,'oil');assert.match(await f.voice('Choose recommended repair'),/Need two earlier/);
 await nextRepair28(f);await f.voice('Remember repair 1 over 2');await nextRepair28(f);
 assert.match(await f.voice('Choose recommended repair'),/No option leads/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Select the current recommendation across intervals through independent approval',async()=>{
 const f=await memory28();await nextRepair28(f,'silver','15m');assert.match(await f.voice('Choose recommended repair'),/Add ema 80/i);
 assert.deepEqual(f.asked,[]);await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[80]);f.live.dispose();
});
const fit28=async(indicators,frame='15m')=>grid28(['Add RSI 14','Save voice study goal','Discard voice setup'],{chartState:()=>({market:'silver',ready:true,frame,indicators})});
test('Fit a saved goal to the current chart with spoken constraints in one turn through approval',async()=>{
 const f=await fit28(['EMA 79']);assert.match(await f.voice('Fit my study goal here with at most one addition within one hour'),/silver 15 minutes.*60 minutes.*Add rsi 56/i);
 assert.deepEqual(f.asked,[]);await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[56]);f.live.dispose();
});
test('Interpret bar allowances on the focused interval, not the goal interval',async()=>{
 const f=await fit28(['EMA 78']);assert.match(await f.voice('Fit my study goal here with at most one addition within one bar'),/tolerance 15 minutes.*Limits conflict/);
 assert.match(await f.voice('Set tolerance to 30 minutes'),/Add rsi 56/i);f.live.dispose();
});
test('Optimize for minimal additions rather than spending spare capacity',async()=>{
 const f=await fit28(['EMA 79','RSI 54']);assert.match(await f.voice('Fit my study goal here with fewest additions within thirty minutes'),/Maximum deviation 30 minutes.*Add nothing/i);
 assert.match(await f.voice('Review budget constraints'),/cap 0/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Protect multiple requirements atomically and recover from a bad protected study',async()=>{
 const f=await fit28(['EMA 79','RSI 55']);
 assert.match(await f.voice('Fit my study goal here with at most two additions within one hour keeping EMA twenty and RSI ten exact'),/No draft created/i);
 assert.match(await f.voice('Fit my study goal here with at most two additions within one hour keeping EMA twenty and RSI fourteen exact'),/Add ema 80, rsi 56/i);
 assert.match(await f.voice('Review budget constraints'),/Protected, ema 20, rsi 14/i);f.live.dispose();
});
test('Reject a one-turn fit if chart evidence changes during interpretation',async()=>{
 let reads=0;const f=await grid28(['Save voice study goal','Discard voice setup'],{chartState:()=>({ready:true,market:'silver',frame:'1h',indicators:++reads===1?['EMA 19']:['EMA 20']})});
 assert.match(await f.voice('Fit my study goal here without adding indicators within two hours'),/Indicators changed/i);
 assert.match(await f.voice('Start voice setup for gold one hour'),/Draft started/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
const wide28='Plan duration budget with 2 additions within 120 minutes';
test('Compare three priorities under the same constraints without replacing the current proposal',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice(wide28);
 assert.match(await f.voice('Compare budget priorities'),/Lowest deviation, 2 slots at 0 minutes.*Fewest additions, 0 slots at 120 minutes.*Balanced, 1 slot at 60 minutes/i);
 assert.match(await f.voice('Review duration budget'),/Add ema 20, ema 22/i);f.live.dispose();
});
test('Balance maximum capacity and tolerance utilization and execute the compromise',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice(wide28);
 assert.match(await f.voice('Prefer balanced limits'),/Maximum deviation 60 minutes.*Add ema 22/i);
 await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[22]);f.live.dispose();
});
test('Reoptimize for fewer additions while retaining the hard cap and explain existing slack',async()=>{
 const f=await pair28(['EMA 19','EMA 24']);await f.voice(wide28);
 assert.match(await f.voice('Prefer fewest additions'),/Add nothing/);
 assert.match(await f.voice('Explain duration budget'),/existing cap.*120 minutes/);
 assert.match(await f.voice('Review budget constraints'),/cap 2.*fewest additions/);f.live.dispose();
});
test('Carry the priority through refreshed evidence, then undo it against current indicators',async()=>{
 const f=await duration28(['EMA 79']);await f.voice(wide28);await f.voice('Prefer fewest additions');f.state.indicators.push('RSI 55');
 assert.match(await f.voice('Refresh duration budget'),/Add nothing/);
 assert.match(await f.voice('Undo budget change'),/Add ema 80, rsi 56/i);f.live.dispose();
});
test('Keep exact requirements under balanced zero time limits and refuse infeasible zero capacity',async()=>{
 const f=await duration28(['EMA 80']);await f.voice(wide28.replace('120','0'));await f.voice('Prefer balanced limits');
 assert.match(await f.voice('Review duration budget'),/Maximum deviation 0 minutes.*rsi 56/i);
 assert.match(await f.voice('Set capacity to 0 additions'),/Limits conflict/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Project queued near matches as candidate coverage and reserve indicator capacity',async()=>{
 const f=await duration28([]);await f.voice('Add EMA 79');await f.voice(wide28);
 assert.match(await f.voice('Project combined budget'),/Retain 1 step.*Add rsi 56.*2 indicator slots.*15 minutes/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Skip already visible draft studies without losing other pending work',async()=>{
 const f=await duration28(['EMA 80']);await f.voice('Add EMA 80');await f.voice('Add SMA 10');await f.voice(wide28);
 assert.match(await f.voice('Project combined budget'),/Skip visible ema 80.*Add rsi 56/i);
 await f.voice('Preview combined budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n),[10,56]);f.live.dispose();
});
test('Keep a price level in order without spending an indicator slot',async()=>{
 const f=await duration28(['EMA 80']);await f.voice('Mark level 25');await f.voice(cap28);
 await f.voice('Preview combined budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.map(s=>s.do),['chart','level','ind']);assert.equal(f.calls[1].price,25);f.live.dispose();
});
test('Expose independent step and indicator limits without dropping queued items',async()=>{
 const f=await duration28([]);for(let i=0;i<6;i++)await f.voice('Mark level '+(25+i));await f.voice(wide28);
 assert.match(await f.voice('Preview combined budget'),/2 indicator slots and 8 total steps/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Protect exact goals from approximate queued substitutions and recheck evidence on approval',async()=>{
 const f=await duration28(['RSI 56']);await f.voice('Add EMA 79');await f.voice(wide28+' keeping EMA 20 exact');
 assert.match(await f.voice('Project combined budget'),/Add ema 80/i);await f.voice('Preview combined budget');assert.equal(f.asked.length,1);
 f.state.indicators.push('EMA 80');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
const reduce28=async()=>{
 const f=await duration28(['EMA 80']);for(const q of ['Mark level 25','Add SMA 10','Add ATR 10',wide28])await f.voice(q);return f;
};
test('Solve minimum draft omissions without altering pending work or price marks',async()=>{
 const f=await reduce28();assert.match(await f.voice('Find draft reductions'),/2 options.*Minimum omissions 1.*none/);
 assert.match(await f.voice('Read draft reduction 1'),/Omit step 2 sma 10.*Add rsi 56.*3 total steps/i);
 assert.match(await f.voice('Read voice setup'),/25.*sma 10.*atr 10/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Protect a specific pending study and identify the unavoidable omission',async()=>{
 const f=await reduce28();assert.match(await f.voice('Find draft reductions keeping step 2'),/1 option.*every option, atr 10/i);
 await f.voice('Preview draft reduction 1');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.map(x=>x.do),['chart','level','ind','ind']);assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].t),['sma','rsi']);f.live.dispose();
});
test('Avoid removing an essential approximate match even when another study consumes the same slot',async()=>{
 const f=await duration28([]);await f.voice('Add EMA 79');await f.voice('Add SMA 10');await f.voice(wide28);
 assert.match(await f.voice('Find draft reductions'),/every option, sma 10/i);assert.match(await f.voice('Read draft reduction 1'),/Add rsi 56.*15 minutes/i);f.live.dispose();
});
test('Reject stale reductions after changed limits and changed evidence',async()=>{
 const f=await reduce28();await f.voice('Find draft reductions');await f.voice('Set tolerance to 60 minutes');
 assert.match(await f.voice('Preview draft reduction 1'),/Find draft reductions first/);
 await f.voice('Find draft reductions');f.state.indicators.push('RSI 56');await f.voice('Preview draft reduction 1');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Do not suggest dropping levels when they are the only way to free steps',async()=>{
 const f=await duration28([]);for(let i=0;i<6;i++)await f.voice('Mark level '+(25+i));await f.voice(wide28);
 assert.match(await f.voice('Find draft reductions'),/cannot resolve.*Levels and protected steps retained/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Count all optimal assignments for a dense seven-goal comparison',async()=>{
 const f=await grid28([...Array.from({length:6},(_,i)=>'Add EMA '+(21+i)),'Save voice study goal','Discard voice setup','Start voice setup for current chart'],{chartState:()=>({market:'silver',ready:true,frame:'1h',indicators:Array.from({length:11},(_,i)=>'EMA '+(30+i))})});
 assert.match(await f.voice('Match duration goal within 1800 minutes'),/0 uncovered.*4200 minutes.*5040 optimal assignments/i);
 assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Report complete omission accurately when chart requirements are already met',async()=>{
 const f=await duration28(['EMA 80','RSI 56']);await f.voice('Add SMA 10');await f.voice('Plan duration budget with 0 additions within 0 minutes');
 await f.voice('Find draft reductions');assert.match(await f.voice('Read draft reduction 1'),/Omit sma 10.*already covered/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Duration assignments agree with exhaustive independent matching on small mixed charts',()=>{
 const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
 const match=runInNewContext(source.slice(source.indexOf(' function matchDurations('),source.indexOf(' function durationFrontier('))+';matchDurations');
 for(let k=1;k<=90;k++){
  const rows=[1,2,3,4].map((v,i)=>({type:i===3?'rsi':'ema',target:i===0&&k%2?null:'add ema '+(100+v),span:5*v+k%5}));
  const pool=['add ema 1','add ema 2','add ema 4','add ema 6','add rsi 3'].slice(0,k%6);
  const limit=k%15,all=[];
  function visit(path,blocked,missing,cost){
   const r=rows[path.length];if(!r){all.push({path,blocked,missing,cost});return;}
   visit([...path,null],blocked+Number(!r.target),missing+1,cost);
   for(const x of pool){const [,t,n]=x.split(' '),d=Math.abs(5*n-r.span);if(t===r.type&&d<=limit&&!path.includes(x))visit([...path,x],blocked,missing,cost+d);}
  }
  visit([],0,0,0);const cmp=(a,b)=>a.blocked-b.blocked||a.missing-b.missing||a.cost-b.cost;
  all.sort(cmp);const best=all.filter(x=>!cmp(x,all[0])),result=match(rows,pool,5,limit);
  assert.equal(cmp(result,all[0]),0);assert.equal(result.assignments,best.length);
  rows.forEach((_,i)=>assert.deepEqual([...result.options[i]].sort(),[...new Set(best.map(x=>x.path[i]))].sort()));
 }
});
const ties28=async()=>{
 const state={market:'silver',frame:'15m',ready:true,indicators:['EMA 84','SMA 44']};
 const f=await grid28(['Add EMA 22','Add SMA 10','Add SMA 12','Add RSI 14','Save voice study goal','Discard voice setup','Start voice setup for current chart','Plan duration budget with 3 additions within 60 minutes'],{chartState:()=>state});
 return {...f,state};
};
test('Enumerate distinct optimal additions across two independent ties and mandatory gaps',async()=>{
 const f=await ties28();assert.match(await f.voice('Review budget ties'),/4 distinct addition sets.*all, rsi 56.*60 minutes/i);
 assert.match(await f.voice('Read budget tie 1'),/ema 88.*sma 48.*rsi 56.*ema 22.*sma 12.*rsi 14/i);f.live.dispose();
});
test('Isolate differences between tied addition sets without repeating shared additions',async()=>{
 const f=await ties28();const text=await f.voice('Compare budget ties 1 and 2');assert.match(text,/first, ema 88.*second, ema 80.*120 minutes/i);assert.doesNotMatch(text,/rsi|sma/i);f.live.dispose();
});
test('Locate options containing a desired converted indicator',async()=>{
 const f=await ties28();assert.match(await f.voice('Which budget ties add EMA 80'),/options, 2, 4/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Choose a complete tie in one turn, undo only its differences and verify approved periods',async()=>{
 const f=await ties28();await f.voice('Choose budget tie 1');assert.match(await f.voice('Review budget constraints'),/Protected, ema 22, sma 12\./i);
 await f.voice('Undo budget change');await f.voice('Choose budget tie 4');await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n).sort((a,b)=>a-b),[40,56,80]);f.live.dispose();
});
test('Reject tie selection after the evidence changes and never stage invalid numbers',async()=>{
 const f=await ties28();assert.match(await f.voice('Choose budget tie 9'),/1 to 4/);f.state.indicators.push('EMA 80');
 assert.match(await f.voice('Choose budget tie 1'),/Recalculate/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Choose a minimum worst-case question sequence for multiple study ties',async()=>{
 const f=await ties28();assert.match(await f.voice('Next budget question'),/With it, 2.*Without it, 2.*Worst case, 2/i);
 await f.voice('Require EMA 80 in budget ties');assert.match(await f.voice('Next budget question'),/Include sma.*Worst case, 1/i);f.live.dispose();
});
test('Narrow by required additions and infer forced periods without renumbering',async()=>{
 const f=await ties28();assert.match(await f.voice('Require EMA 80 in budget ties'),/options, 2, 4.*ema 80.*rsi 56/i);
 assert.match(await f.voice('Which budget ties add SMA 40'),/options, 4\./i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Preserve viable alternatives after a contradictory exclusion and block filtered choices',async()=>{
 const f=await ties28();await f.voice('Exclude EMA 80 in budget ties');assert.match(await f.voice('Exclude EMA 88 in budget ties'),/conflicts/);
 assert.match(await f.voice('Choose budget tie 2'),/filtered out/);assert.match(await f.voice('Show remaining ties'),/options, 1, 3/);f.live.dispose();
});
test('Reverse filters separately from constraint edits and refuse ambiguous selection',async()=>{
 const f=await ties28();await f.voice('Require EMA 80 in budget ties');await f.voice('Exclude SMA 48 in budget ties');
 assert.match(await f.voice('Undo tie filter'),/options, 2, 4/);assert.match(await f.voice('Choose remaining tie'),/ambiguous/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Resolve the only surviving allocation and preserve approval control',async()=>{
 const f=await ties28();await f.voice('Require EMA 80 in budget ties');await f.voice('Exclude SMA 48 in budget ties');
 await f.voice('Choose remaining tie');await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n).sort((a,b)=>a-b),[40,56,80]);f.live.dispose();
});
test('Answer the last question by reference and automatically ask the next discriminating question',async()=>{
 const f=await ties28();assert.match(await f.voice('Next budget question'),/Include ema 88/i);
 assert.match(await f.voice('Exclude that study'),/Include sma 48.*1 decision/i);
 assert.match(await f.voice('Include that study'),/Remaining options, 2\..*ema 80.*sma 48/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Explain the implications of both answers without closing the current question',async()=>{
 const f=await ties28();await f.voice('Next budget question');
 assert.match(await f.voice('What changes either way'),/Including ema 88 requires ema 88.*Excluding it requires ema 80/i);
 await f.voice('Include that study');assert.match(await f.voice('Show remaining ties'),/1, 3/);f.live.dispose();
});
test('Choose another study to disambiguate without filtering the original options',async()=>{
 const f=await ties28();await f.voice('Next budget question');assert.match(await f.voice('Ask about another study'),/Include sma 48/i);
 await f.voice('Exclude that study');assert.match(await f.voice('Show remaining ties'),/3, 4/);f.live.dispose();
});
test('Disallow references after a topic change or changed chart state',async()=>{
 const f=await ties28();await f.voice('Next budget question');await f.voice('Read voice setup');
 assert.match(await f.voice('Include that study'),/question first/);await f.voice('Next budget question');f.state.indicators.push('EMA 80');
 assert.match(await f.voice('Exclude that study'),/Recalculate/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Carry a guided decision sequence through approval without selecting the last answer automatically',async()=>{
 const f=await ties28();for(const q of ['Next budget question','Exclude that study','Exclude that study','Choose remaining tie'])await f.voice(q);
 assert.deepEqual(f.asked,[]);await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n).sort((a,b)=>a-b),[40,56,80]);f.live.dispose();
});
const filtered28=async()=>{
 const f=await ties28();await f.voice('Exclude EMA 88 in budget ties');await f.voice('Require SMA 40 in budget ties');return f;
};
test('Separate user decisions from implied additions when revisiting a tie',async()=>{
 const f=await filtered28();assert.match(await f.voice('Review tie answers'),/exclude ema 88, include sma 40.*Implied additions, ema 80/i);f.live.dispose();
});
test('Explain all answers that exclude a specific option without changing the active subset',async()=>{
 const f=await filtered28();assert.match(await f.voice('Explain excluded tie 1'),/exclude ema 88, include sma 40.*4 options/i);
 assert.match(await f.voice('Show remaining ties'),/options, 4\./);f.live.dispose();
});
test('Restore only conflicting choices and undo multiple releases as one action',async()=>{
 const f=await filtered28();assert.match(await f.voice('Restore excluded tie 2'),/options, 2, 4\./);
 assert.match(await f.voice('Undo tie filter'),/options, 4\./);
 assert.match(await f.voice('Restore excluded tie 1'),/options, 1, 2, 3, 4\./);
 assert.match(await f.voice('Undo tie filter'),/options, 4\./);f.live.dispose();
});
test('Distinguish unavoidable requirements from recoverable conflicts and find nearest candidates',async()=>{
 const f=await filtered28();assert.match(await f.voice('Exclude RSI 56 in budget ties'),/Every optimal set requires rsi 56/i);
 assert.match(await f.voice('Require EMA 88 in budget ties'),/Minimum answers to revisit, 1.*Closest options, 3/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Reverse one answer and apply the revised choice only through approval',async()=>{
 const f=await filtered28();assert.match(await f.voice('Reverse last tie answer'),/options, 2\./);await f.voice('Choose remaining tie');await f.voice('Preview duration budget');
 assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n).sort((a,b)=>a-b),[48,56,80]);f.live.dispose();
});
test('Replay answers after unrelated changes and preserve undo for each narrowing decision',async()=>{
 const f=await filtered28();f.state.indicators.push('ATR 11');
 assert.match(await f.voice('Refresh duration budget'),/Answers restored, 2.*Remaining options, 4\./i);
 assert.match(await f.voice('Undo tie filter'),/options, 2, 4/i);f.live.dispose();
});
test('Rebase answers by actual additions when an earlier positive requirement becomes visible',async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','EMA 88');await f.voice('Refresh duration budget');
 assert.match(await f.voice('Review duration budget'),/settled, 2.*Add ema 80, sma 48, rsi 56/i);f.live.dispose();
});
test('Preserve a narrowed decision after undoing selection or a cap change',async()=>{
 const f=await filtered28();await f.voice('Choose remaining tie');await f.voice('Undo budget change');
 assert.match(await f.voice('Show remaining ties'),/options, 4\./i);await f.voice('Set capacity to 5 additions');await f.voice('Undo budget change');
 assert.match(await f.voice('Show remaining ties'),/options, 4\./i);f.live.dispose();
});
test('Conflict during refresh keeps old answers available if the chart returns',async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','SMA 48');
 assert.match(await f.voice('Refresh duration budget'),/conflicts.*exclude ema 88/i);
 await f.voice('Preview duration budget');assert.deepEqual(f.asked,[]);f.state.indicators.splice(2);assert.match(await f.voice('Show remaining ties'),/options, 4\./);f.live.dispose();
});
test('Discard incompatible tie answers explicitly without changing limits and require approval',async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','SMA 48');await f.voice('Refresh duration budget');
 await f.voice('Refresh ignoring tie answers');await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n).sort((a,b)=>a-b),[56,80,88]);f.live.dispose();
});
test('Recover preferences across a temporary unique allocation and a second chart change',async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','EMA 88');await f.voice('Refresh duration budget');
 f.state.indicators.splice(2);assert.match(await f.voice('Refresh duration budget'),/restored, 2.*options, 4\./i);
 await f.voice('Choose remaining tie');await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n).sort((a,b)=>a-b),[40,56,80]);f.live.dispose();
});
test('Identify whether an answer is settled by actual evidence or by every surviving solution',async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','EMA 88');await f.voice('Refresh duration budget');
 assert.match(await f.voice('Review settled answers'),/include sma 40 already visible/i);
 f.state.indicators.splice(2);f.state.indicators.push('EMA 80','EMA 88');await f.voice('Refresh duration budget');
 assert.match(await f.voice('Review settled answers'),/include sma 40 settled by the current options/i);f.live.dispose();
});
test('Diagnose unavoidable answer conflicts across the entire refreshed frontier',async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','SMA 48');
 assert.match(await f.voice('Refresh duration budget'),/Minimum answers to revisit, 1.*Unavoidable, ema 88/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Remove only one obsolete answer during refresh and retain the independent choice',async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','SMA 48');
 assert.match(await f.voice('Refresh without answer for RSI 56'),/No earlier answer/);
 assert.match(await f.voice('Refresh without answer for EMA 88'),/settled, 1/i);
 f.state.indicators.splice(2);assert.match(await f.voice('Refresh duration budget'),/options, 3, 4/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
const conflict28=async()=>{
 const f=await filtered28();f.state.indicators.push('SMA 40','SMA 48');
 assert.match(await f.voice('Refresh duration budget'),/Refresh repair options, 1/i);return f;
};
test('Read the minimal answer repair before changing anything',async()=>{
 const f=await conflict28();assert.match(await f.voice('Read refresh repair 1'),/exclude ema 88.*Retain 1.*addition sets, 1/i);
 assert.match(await f.voice('Choose refresh repair 2'),/1 to 1/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Apply a minimal correction through a separate guarded preview',async()=>{
 const f=await conflict28();assert.match(await f.voice('Choose refresh repair 1'),/settled, 1.*ema 80, ema 88, rsi 56/i);
 assert.deepEqual(f.asked,[]);await f.voice('Preview duration budget');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(s=>s.list[0].n).sort((a,b)=>a-b),[56,80,88]);f.live.dispose();
});
test('Restore original decisions only after evidence returns, without reviving a preview',async()=>{
 const f=await conflict28();f.state.indicators.push('ATR 12');assert.match(await f.voice('Choose refresh repair 1'),/evidence changed/i);
 f.state.indicators.pop();await f.voice('Choose refresh repair 1');assert.match(await f.voice('Restore pre-refresh answers'),/original chart indicators/i);
 f.state.indicators.splice(2);assert.match(await f.voice('Restore pre-refresh answers'),/decisions restored/i);
 assert.match(await f.voice('Show remaining ties'),/options, 4\./);await f.voice('Preview duration budget');assert.deepEqual(f.asked,[]);f.live.dispose();
});
