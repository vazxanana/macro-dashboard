import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk30(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks30,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
const Tasks30=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid30(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk30(false,{ask:async (q,check)=>{const steps=Tasks30.plan(q),r=await (check?Tasks30.runVoicePreview(steps,env,check):Tasks30.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
async function markets30(){
 const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const f=await grid30(['Add RSI 14','Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state});
 const sample=async(market,frame,indicators)=>{Object.assign(state,{market,frame,indicators});await f.voice('Sample current chart');};
 await sample('gold','30m',['EMA 40','RSI 28']);await sample('silver','1h',['RSI 14']);
 return {...f,state,sample};
}
test('Minimize additions by selecting a single exact chart for each market',async()=>{
 const f=await markets30();assert.match(await f.voice('Plan market review'),/2 markets.*minimum additions, 1.*sample 2 needs 0, sample 3 needs 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Use the same interval on every market even when a mixed setup costs less',async()=>{
 const f=await markets30();assert.match(await f.voice('Plan uniform market review'),/minimum additions, 2.*sample 1 needs 1, sample 3 needs 1/i);f.live.dispose();
});
test('Use live studies on the focused sample and quantify a shortfall without dropping markets',async()=>{
 const f=await markets30();f.state.indicators=[];assert.match(await f.voice('Plan market review with 1 addition'),/at least 2 additions.*Short by 1/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Distinguish impossible exact conversion from missing common frame',async()=>{
 const f=await markets30();await f.sample('oil','4h',[]);assert.match(await f.voice('Plan market review'),/No exact setup.*oil/i);
 await f.voice('Forget chart sample 4');await f.sample('oil','15m',[]);assert.match(await f.voice('Plan uniform market review'),/No shared sampled interval/i);f.live.dispose();
});
test('Show both equal cost options without navigating on ambiguous intent',async()=>{
 const f=await markets30();await f.sample('silver','30m',['EMA 40']);assert.match(await f.voice('Plan market review'),/sample 3 needs 1 or sample 2 needs 0, sample 4 needs 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function selected30(){
 const f=await markets30();await f.voice('Plan uniform market review');await f.voice('Choose market review 1');return f;
}
test('Read an alternative with exact converted periods without changing charts',async()=>{
 const f=await markets30();await f.sample('silver','30m',['EMA 40']);await f.voice('Plan market review');
 assert.match(await f.voice('Read market review 2'),/gold 30 minutes.*already matched.*silver 30 minutes.*add rsi 28/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Start on the focused market, approve a gap, verify and visit the second without automatic edits',async()=>{
 const f=await selected30();assert.deepEqual(f.calls,[]);await f.voice('Preview market review');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(x=>x.list[0].n),[20]);
 assert.match(await f.voice('Verify market review'),/Still missing/i);f.state.indicators.push('EMA 20');
 assert.match(await f.voice('Verify market review'),/Next chart, gold 1 hour/i);
 await f.voice('Open market review');assert.equal(f.calls.at(-1).market,'xau');
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});
 await f.voice('Preview market review');await f.voice('Apply chart setup');f.state.indicators.push('RSI 14');
 assert.match(await f.voice('Verify market review'),/All 2 markets verified/i);assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(x=>x.list[0].n),[20,14]);f.live.dispose();
});
test('Reject lost baseline studies and changed focus before approval',async()=>{
 const f=await selected30();f.state.indicators=[];assert.match(await f.voice('Preview market review'),/disappeared/);
 f.state.indicators=['RSI 14'];await f.voice('Preview market review');f.state.market='gold';await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Cancel a pending market review without granting stale approval',async()=>{
 const f=await selected30();await f.voice('Preview market review');assert.equal(f.asked.length,1);await f.voice('Cancel market review');
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reject stale selection after changing the sample pool',async()=>{
 const f=await selected30();await f.voice('Forget chart sample 1');assert.match(await f.voice('Open market review'),/fresh market review/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Resume after manual progress with the remaining additions and nearest expiry',async()=>{
 const f=await selected30();f.state.indicators.push('EMA 20');assert.match(await f.voice('Resume market review'),/0 of 2 checked.*silver 1 hour.*1 planned additions left.*expiry/i);
 await f.voice('Verify market review');assert.match(await f.voice('Resume market review'),/1 of 2 checked.*gold 1 hour/i);f.live.dispose();
});
test('Postpone a blocked chart and return to it after verifying the other market',async()=>{
 const f=await selected30();await f.voice('Preview market review');await f.voice('Postpone market review');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Open market review');assert.equal(f.calls[0].market,'xau');
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20','RSI 14']});
 assert.match(await f.voice('Verify market review'),/Next chart, silver/i);assert.match(await f.voice('Postpone market review'),/Only one chart/);f.live.dispose();
});
test('Undo a queue change before verification without navigating',async()=>{
 const f=await selected30();await f.voice('Postpone market review');assert.match(await f.voice('Undo postponement for market review'),/restored.*silver/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Return to the starting chart even if an observation was removed during interruption',async()=>{
 const f=await selected30();f.state.market='gold';await f.voice('Forget chart sample 1');await f.voice('Return from market review');
 assert.deepEqual(f.calls.map(x=>[x.market,x.frame]),[['xag','1h']]);f.live.dispose();
});
test('Let an unused candidate expire without losing valid selected markets',async()=>{
 let now=0;const state={ready:true,market:'gold',frame:'1h',indicators:[]};
 const f=await grid30(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 now=50000;Object.assign(state,{frame:'30m',indicators:['EMA 40']});await f.voice('Sample current chart');
 now=70000;Object.assign(state,{market:'silver',indicators:[]});await f.voice('Sample current chart');
 await f.voice('Plan market review');await f.voice('Choose market review 1');now=125000;
 await f.voice('Preview market review');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40]);f.live.dispose();
});
test('Selecting another tied option clears undo history from the old choice',async()=>{
 const f=await markets30();await f.sample('silver','30m',['EMA 40']);await f.voice('Plan market review');await f.voice('Choose market review 1');
 await f.voice('Postpone market review');await f.voice('Choose market review 2');assert.match(await f.voice('Undo postponement for market review'),/No unverified/);f.live.dispose();
});
async function drift30(limit=4){
 const f=await markets30();f.state.indicators.push('SMA 9');
 await f.voice('Plan uniform market review with '+limit+' additions');await f.voice('Choose market review 1');
 f.state.indicators=['WMA 8'];return f;
}
test('Diagnose unrelated losses separately from changed goal studies and preserve the remaining visit allowance',async()=>{
 const f=await drift30(3);assert.match(await f.voice('Reconcile market review'),/Missing goal, ema 20, rsi 14.*Other losses, sma 9.*unrelated studies, wma 8.*1 more addition/i);
 assert.match(await f.voice('Restore baseline for market review'),/exceeds.*by 1/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Accept an intentional deletion without weakening the saved goal or skipping approval',async()=>{
 const f=await drift30(3);await f.voice('Accept changes for market review');await f.voice('Preview market review');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(x=>x.list[0].n),[20,14]);
 f.state.indicators.push('RSI 14','EMA 20');assert.match(await f.voice('Verify market review'),/Next chart, gold/i);f.live.dispose();
});
test('Restore the full baseline and protect newly observed indicators when verifying the repair',async()=>{
 const f=await drift30();await f.voice('Restore baseline for market review');await f.voice('Preview market review');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(x=>x.list[0].n),[20,14,9]);f.state.indicators=['EMA 20','RSI 14','SMA 9'];
 assert.match(await f.voice('Verify market review'),/missing.*wma 8/i);f.live.dispose();
});
test('Keep preexisting approval invalid after reconciling even if the original studies return',async()=>{
 const f=await selected30();await f.voice('Preview market review');f.state.indicators.push('SMA 9');await f.voice('Accept changes for market review');
 f.state.indicators.pop();await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function lastGold30(limit=2){
 const f=await markets30();await f.voice('Plan market review with '+limit+' additions');await f.voice('Choose market review 1');
 f.state.indicators.push('EMA 20');await f.voice('Verify market review');return f;
}
test('Rank same-market alternatives with the remaining allowance after earlier checks',async()=>{
 const f=await lastGold30(1);assert.match(await f.voice('Find market review alternatives'),/Sample 1.*1 addition.*over by 1/i);
 assert.match(await f.voice('Replace market review with sample 1'),/exceeds.*by 1/i);await f.voice('Open market review');assert.equal(f.calls[0].frame,'30m');f.live.dispose();
});
test('Recover on another interval and finish the original market set without repeating checks',async()=>{
 const f=await lastGold30();assert.match(await f.voice('Replace market review with sample 1'),/1 earlier checks retained/i);
 assert.deepEqual(f.calls,[]);await f.voice('Open market review');assert.equal(f.calls[0].frame,'1h');
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});await f.voice('Preview market review');await f.voice('Apply chart setup');
 assert.equal(f.calls.at(-1).list[0].n,14);f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify market review'),/All 2 markets verified/i);f.live.dispose();
});
test('Do not replace a market with another market or relax uniformity',async()=>{
 const f=await lastGold30();assert.match(await f.voice('Replace market review with sample 3'),/alternate sample for gold/i);f.live.dispose();
 const g=await selected30();assert.match(await g.voice('Replace market review with sample 2'),/shared interval requirement/i);g.live.dispose();
});
test('Undo an interval replacement and withdraw its unapproved preview',async()=>{
 const f=await lastGold30();await f.voice('Replace market review with sample 1');Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});
 await f.voice('Preview market review');await f.voice('Undo market review replacement');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Open market review');assert.equal(f.calls[0].frame,'30m');f.live.dispose();
});
test('Replace an expired current chart without reviving it through undo',async()=>{
 let now=0;const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const f=await grid30(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 now=50000;Object.assign(state,{frame:'30m',indicators:[]});await f.voice('Sample current chart');
 now=70000;Object.assign(state,{market:'silver',indicators:['EMA 40']});await f.voice('Sample current chart');
 await f.voice('Plan market review');await f.voice('Choose market review 1');await f.voice('Verify market review');now=125000;
 assert.match(await f.voice('Replace market review with sample 2'),/1 earlier checks retained/);
 assert.match(await f.voice('Undo market review replacement'),/No current replacement/);await f.voice('Open market review');
 assert.equal(f.calls[0].frame,'30m');f.live.dispose();
});
async function timed30(){
 let now=0;const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const f=await grid30(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 const add=async(t,market,frame,indicators)=>{now=t;Object.assign(state,{market,frame,indicators});await f.voice('Sample current chart')};
 await add(40000,'gold','30m',[]);await add(60000,'silver','1h',['EMA 20']);await add(70000,'silver','30m',[]);now=80000;
 return {...f,state,time:t=>now=t};
}
test('Compare cost versus freshness without listing dominated combinations or replacing the chosen route',async()=>{
 const f=await timed30();await f.voice('Plan market review');await f.voice('Choose market review 1');
 const report=await f.voice('Compare market review strategies');assert.match(report,/1 and 3.*0 additions.*40 seconds.*2 and 3.*1 addition.*80 seconds/i);assert.doesNotMatch(report,/and 4/);
 await f.voice('Open market review');assert.equal(f.calls[0].frame,'1h');f.live.dispose();
});
test('Require observations to survive strictly beyond the requested duration and preserve that horizon on replacement',async()=>{
 const f=await timed30();assert.match(await f.voice('Plan market review with 1 addition for 40 seconds'),/sample 2 needs 1, sample 3 needs 0/i);
 await f.voice('Choose market review 1');assert.match(await f.voice('Find market review alternatives'),/No other current/);f.time(125000);await f.voice('Open market review');assert.equal(f.calls[0].frame,'30m');f.live.dispose();
});
test('Diagnose the binding market and maximum remaining lifetime without dropping a target',async()=>{
 const f=await timed30();assert.match(await f.voice('Plan market review for 80 seconds'),/Best first expiry in 80 seconds.*Refresh observations for gold/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Find the cost of the shared interval under a simultaneous freshness constraint',async()=>{
 const f=await timed30();assert.match(await f.voice('Plan uniform market review with 1 addition for 50 seconds'),/at least 2 additions.*Short by 1/i);
 assert.match(await f.voice('Compare uniform market review strategies with 1 addition'),/Samples 1 and 3.*Current plan unchanged/i);f.live.dispose();
});
test('Explain the exact tradeoff against the cheapest viable option',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');
 assert.match(await f.voice('Explain market strategy 2'),/1 extra addition buys 40 more seconds.*gold 30 minutes/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Rank by estimated margin and surface ties without silently selecting',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');
 assert.match(await f.voice('Recommend market strategy at 10 seconds per addition'),/Best option 2.*70 seconds/i);
 assert.match(await f.voice('Recommend market strategy at 40 seconds per addition'),/Tied options 1 and 2/i);
 assert.match(await f.voice('Recommend market strategy at 50 seconds per addition'),/Best option 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Keep stable option numbers after expiry and execute the longer-lived plan with approval',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');f.time(125000);
 assert.match(await f.voice('Choose market strategy 1'),/unavailable/);await f.voice('Choose market strategy 2');assert.deepEqual(f.calls,[]);
 await f.voice('Open market review');assert.equal(f.calls[0].frame,'30m');Object.assign(f.state,{market:'gold',frame:'30m',indicators:[]});
 await f.voice('Preview market review');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,40);f.live.dispose();
});
test('Refuse stale comparison after a focused indicator changes',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');f.state.indicators.push('EMA 40');
 assert.match(await f.voice('Choose market strategy 1'),/Compare strategies again/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Protect a selected review from replacement by a later comparison',async()=>{
 const f=await selected30();await f.voice('Compare market review strategies');assert.match(await f.voice('Choose market strategy 1'),/Finish or cancel/i);
 assert.match(await f.voice('Resume market review'),/silver 1 hour/i);f.live.dispose();
});
test('Minimize worst lost margin across a range rather than optimizing only the slow endpoint',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');
 assert.match(await f.voice('Stress test market strategies from 10 to 50 seconds per addition allowing 5 seconds overhead'),/Best option 2.*Worst margin 25 seconds.*at most 10 seconds/i);
 await f.voice('Use recommended market strategy');assert.deepEqual(f.calls,[]);await f.voice('Open market review');assert.equal(f.calls[0].frame,'30m');f.live.dispose();
});
test('Reject a strategy that reaches expiry exactly after including travel and approvals',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');
 assert.match(await f.voice('Stress test market strategies from 1 to 50 seconds per addition allowing 30 seconds overhead'),/Best option 1.*Worst margin 10 seconds/i);f.live.dispose();
});
test('Recognize when only the optimistic estimate is feasible and withdraw earlier advice',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');await f.voice('Recommend market strategy at 5 seconds per addition');
 assert.match(await f.voice('Stress test market strategies from 5 to 50 seconds per addition allowing 40 seconds overhead'),/Only the faster estimate fits/i);
 assert.match(await f.voice('Use recommended market strategy'),/recommendation first/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Do not silently select a different strategy after deliberation consumes margin',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');await f.voice('Stress test market strategies from 10 to 50 seconds per addition');
 f.time(111000);assert.match(await f.voice('Use recommended market strategy'),/changed or tied/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Require explicit choice after a tie over the full uncertainty range',async()=>{
 const f=await timed30();await f.voice('Compare market review strategies');
 assert.match(await f.voice('Stress test market strategies from 20 to 60 seconds per addition'),/Tied options 1 and 2/);
 assert.match(await f.voice('Use recommended market strategy'),/changed or tied/i);f.live.dispose();
});
async function pace30(){
 const f=await timed30();Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20']});
 await f.voice('Plan uniform market review');await f.voice('Choose market review 1');return f;
}
const schedule30='Schedule market review at 25 seconds per chart plus 5 seconds per addition';
test('Rescue a review by verifying the urgent chart first instead of requiring all checks before the first expiry',async()=>{
 const f=await pace30();assert.match(await f.voice(schedule30),/sample 1 then sample 3.*Estimated 50 seconds.*margin 15 seconds.*gained, 25/i);
 assert.deepEqual(f.calls,[]);await f.voice('Use review schedule');await f.voice('Open market review');assert.equal(f.calls[0].market,'xau');
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});f.time(109000);
 assert.match(await f.voice('Verify market review'),/Next chart, silver.*margin 46 seconds/i);
 f.time(160000);assert.match(await f.voice('Check review schedule'),/sample 3 misses.*more than 5 seconds/i);f.live.dispose();
});
test('Do not adopt a schedule after its decision margin elapsed',async()=>{
 const f=await pace30();await f.voice(schedule30);f.time(95000);assert.match(await f.voice('Use review schedule'),/no longer fits/i);
 assert.match(await f.voice('Resume market review'),/Next, silver/i);f.live.dispose();
});
test('Reject a stale schedule after postponement',async()=>{
 const f=await pace30();await f.voice(schedule30);await f.voice('Postpone market review');
 assert.match(await f.voice('Use review schedule'),/again/i);f.live.dispose();
});
test('Count remaining indicator work and identify an impossible final deadline',async()=>{
 const f=await timed30();await f.voice('Plan uniform market review for 45 seconds');await f.voice('Choose market review 1');
 assert.match(await f.voice('Schedule market review at 20 seconds per chart plus 40 seconds per addition'),/No order fits.*sample 4.*more than 10 seconds/i);f.live.dispose();
});
async function learning30(){
 const f=await pace30();await f.voice(schedule30);await f.voice('Use review schedule');await f.voice('Learn review pace');
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});return f;
}
test('Learn only from finished checks in the same call and exclude a declared interruption',async()=>{
 const f=await learning30();f.time(85000);await f.voice('Pause review pace');f.time(95000);await f.voice('Resume review pace');
 f.time(105000);await f.voice('Verify market review');assert.match(await f.voice('Explain review pace'),/60 percent/);
 assert.match(await f.voice('Check review schedule'),/margin 50 seconds/);f.live.dispose();
});
test('Preview learned adjustments, require explicit adoption and avoid compounding',async()=>{
 const f=await learning30();f.time(110000);await f.voice('Verify market review');
 assert.match(await f.voice('Apply review pace'),/Estimated 30 seconds/i);
 assert.match(await f.voice('Check review schedule'),/Estimated 25 seconds/i);await f.voice('Use review schedule');
 assert.match(await f.voice('Apply review pace'),/Estimated 30 seconds/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Do not learn from paused or failed verification',async()=>{
 const f=await learning30();f.time(90000);f.state.indicators=[];await f.voice('Verify market review');
 assert.match(await f.voice('Explain review pace'),/No timed checks/);await f.voice('Pause review pace');
 f.state.indicators=['EMA 20'];await f.voice('Verify market review');assert.match(await f.voice('Explain review pace'),/No timed checks/);f.live.dispose();
});
test('Forget measurements and withdraw pending personalized schedule without changing the original',async()=>{
 const f=await learning30();f.time(110000);await f.voice('Verify market review');await f.voice('Apply review pace');await f.voice('Forget review pace');
 assert.match(await f.voice('Use review schedule'),/again/i);assert.match(await f.voice('Check review schedule'),/Estimated 25 seconds/);f.live.dispose();
});
test('Compute the two-visit median and clear it with the chart samples',async()=>{
 const f=await learning30();f.time(90000);await f.voice('Verify market review');
 await f.voice('Learn review pace');f.state.market='silver';f.time(150000);await f.voice('Verify market review');
 assert.match(await f.voice('Explain review pace'),/2 verified checks.*140 percent/i);
 await f.voice('Clear chart samples');assert.match(await f.voice('Explain review pace'),/No timed checks/);f.live.dispose();
});
async function mixedPace30(){
 const f=await timed30();await f.voice('Plan market review for 45 seconds');await f.voice('Choose market review 1');
 await f.voice('Schedule market review at 10 seconds per chart plus 5 seconds per addition');await f.voice('Use review schedule');await f.voice('Learn review pace');
 Object.assign(f.state,{market:'gold',frame:'30m',indicators:['EMA 40']});f.time(110000);await f.voice('Verify market review');return f;
}
test('Separate verification-only checks from visits with planned additions',async()=>{
 const f=await mixedPace30();await f.voice('Learn review pace');Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20']});f.time(115000);
 await f.voice('Verify market review');assert.match(await f.voice('Compare review pace'),/Verification only, median 5 seconds.*1 planned addition, median 30 seconds/i);f.live.dispose();
});
test('Keep original estimates for unobserved workloads rather than applying a slow edit to a simple check',async()=>{
 const f=await mixedPace30();assert.match(await f.voice('Apply review pace'),/Estimated 20 seconds/i);
 assert.match(await f.voice('Apply matched review pace'),/Estimated 10 seconds/i);await f.voice('Use review schedule');assert.match(await f.voice('Check review schedule'),/Estimated 10 seconds/);f.live.dispose();
});
test('Use the observed duration on another visit with the same workload',async()=>{
 const f=await learning30();f.time(94000);await f.voice('Verify market review');
 assert.match(await f.voice('Apply matched review pace'),/Estimated 14 seconds/i);f.live.dispose();
});
test('Discard an interrupted outlier and retain earlier observations',async()=>{
 const f=await learning30();f.time(90000);await f.voice('Verify market review');await f.voice('Learn review pace');f.state.market='silver';f.time(150000);await f.voice('Verify market review');
 assert.match(await f.voice('Undo last review pace'),/60 second measurement.*1 remaining/i);assert.match(await f.voice('Explain review pace'),/40 percent/i);f.live.dispose();
});
test('Repeated measurement requests do not shorten an active timing sample',async()=>{
 const f=await learning30();f.time(90000);await f.voice('Learn review pace');f.time(100000);await f.voice('Verify market review');
 assert.match(await f.voice('Explain review pace'),/80 percent/i);f.live.dispose();
});
async function pattern30(){
 const f=await markets30();await f.sample('oil','1h',['RSI 14']);await f.voice('Plan uniform market review');await f.voice('Choose market review 1');
 await f.voice('Verify market review');await f.voice('Verify market review');return f;
}
test('Count a failed check once per observation and avoid treating retries as a recurring issue',async()=>{
 const f=await pattern30();assert.match(await f.voice('Inspect review patterns'),/ema on 1/i);
 f.state.indicators.push('EMA 20');assert.doesNotMatch(await f.voice('Verify market review'),/recurring/i);f.live.dispose();
});
test('Warn about a recurring missing study only when the next chart needs it',async()=>{
 const f=await pattern30();f.state.indicators.push('EMA 20');await f.voice('Verify market review');
 Object.assign(f.state,{market:'gold',indicators:['EMA 20','RSI 14']});await f.voice('Verify market review');
 Object.assign(f.state,{market:'silver',indicators:['RSI 14']});await f.voice('Verify market review');
 await f.voice('Plan uniform market review');assert.match(await f.voice('Choose market review 1'),/Double-check ema 20/i);
 await f.voice('Dismiss last review issue');assert.doesNotMatch(await f.voice('Choose market review 1'),/Double-check/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Distinguish missing baseline indicators from wrong focus and clear only the coaching history',async()=>{
 const f=await selected30();f.state.market='oil';await f.voice('Verify market review');f.state.market='silver';f.state.indicators=['EMA 20'];await f.voice('Verify market review');
 assert.match(await f.voice('Inspect review patterns'),/wrong chart on 1.*baseline loss on 1/i);await f.voice('Forget review patterns');
 assert.match(await f.voice('Inspect review patterns'),/No review issues/i);assert.match(await f.voice('Resume market review'),/silver 1 hour/i);f.live.dispose();
});
test('Prompt for the actual next chart after wrong-focus failures at distinct targets',async()=>{
 const f=await selected30();f.state.market='oil';await f.voice('Verify market review');await f.voice('Postpone market review');await f.voice('Verify market review');
 Object.assign(f.state,{market:'gold',indicators:['EMA 20','RSI 14']});assert.match(await f.voice('Verify market review'),/Confirm silver 1 hour is focused/i);
 await f.voice('Clear chart samples');assert.match(await f.voice('Inspect review patterns'),/No review issues/i);f.live.dispose();
});
async function recurring30(){
 const f=await pattern30();await f.voice('Postpone market review');await f.voice('Postpone market review');
 Object.assign(f.state,{market:'silver',indicators:['RSI 14']});await f.voice('Verify market review');
 f.state.indicators=[];await f.voice('Accept changes for market review');return f;
}
test('Preview only recurring gaps, then verify that one-off work remains outstanding',async()=>{
 const f=await recurring30();await f.voice('Preview recurring gaps');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(s=>s.do==='ind').map(x=>x.list[0].n),[20]);
 f.state.indicators=['EMA 20'];assert.match(await f.voice('Verify market review'),/Still missing, add rsi 14/i);
 await f.voice('Preview market review');await f.voice('Apply chart setup');assert.equal(f.calls.at(-1).list[0].n,14);f.live.dispose();
});
test('Withdrawing a pattern invalidates its pending targeted preview',async()=>{
 const f=await recurring30();await f.voice('Preview recurring gaps');assert.equal(f.asked.length,1);
 await f.voice('Dismiss last review issue');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Protect studies added after sampling but before preview through final verification',async()=>{
 const f=await selected30();f.state.indicators.push('SMA 9');await f.voice('Preview market review');await f.voice('Apply chart setup');
 f.state.indicators=['EMA 20','RSI 14'];assert.match(await f.voice('Verify market review'),/Still missing, add sma 9/i);
 await f.voice('Restore baseline for market review');await f.voice('Preview market review');await f.voice('Apply chart setup');
 assert.equal(f.calls.at(-1).list[0].n,9);f.live.dispose();
});
async function checked30(){
 const f=await pace30();f.state.indicators.push('SMA 10','ATR 5');await f.voice('Verify market review');
 f.time(90000);Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20','SMA 10','RSI 14']});await f.voice('Verify market review');f.time(95000);return f;
}
test('Separate actual verification time from sample capture and refresh only on exact recheck',async()=>{
 const f=await checked30();assert.match(await f.voice('Audit verified charts'),/sample 3.*checked 15 seconds ago.*spread 10 seconds.*oldest sample 3/i);
 await f.voice('Revisit checked sample 3');assert.equal(f.calls[0].market,'xag');
 Object.assign(f.state,{market:'silver',indicators:['ATR 5','EMA 20','SMA 10']});await f.voice('Recheck verified charts');
 assert.match(await f.voice('Audit verified charts'),/spread 5 seconds.*oldest sample 1/i);f.live.dispose();
});
test('Compare common and divergent non-goal studies from verified settings',async()=>{
 const f=await checked30();assert.match(await f.voice('Compare verified charts'),/shared beyond the goal, sma 600 minutes.*sample 3.*atr 300 minutes.*sample 1.*rsi 840 minutes/i);f.live.dispose();
});
test('Identify required reversions separately from incidental drift without rewriting prior observations',async()=>{
 const f=await checked30();f.state.indicators=['ATR 9'];assert.match(await f.voice('Recheck verified charts'),/Missing required settings, ema 20.*new settings, atr 9/i);
 f.state.indicators.push('EMA 20');assert.match(await f.voice('Recheck verified charts'),/Required settings intact.*sma 10, rsi 14/i);
 assert.match(await f.voice('Audit verified charts'),/spread 10 seconds/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Revisit a checked chart mid-review without advancing or allowing an unchecked target',async()=>{
 const f=await lastGold30();assert.match(await f.voice('Revisit checked sample 2'),/previously checked/);assert.deepEqual(f.calls,[]);
 f.state.market='oil';await f.voice('Revisit checked sample 3');assert.equal(f.calls[0].market,'xag');
 assert.match(await f.voice('Resume market review'),/1 of 2 checked.*gold/i);f.live.dispose();
});
test('Do not announce a clean finish when a previous chart has a known unresolved mismatch',async()=>{
 const f=await lastGold30();f.state.indicators=[];await f.voice('Recheck verified charts');
 Object.assign(f.state,{market:'gold',frame:'30m',indicators:['EMA 40','RSI 28']});
 assert.match(await f.voice('Verify market review'),/changed on checked samples 3/i);
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20','RSI 14']});await f.voice('Recheck verified charts');
 assert.match(await f.voice('Resume market review'),/All selected charts checked/i);f.live.dispose();
});
const align30='Align verified charts within 10 seconds at 4 seconds per chart';
test('Find the minimum refresh set accounting for age at the projected finish',async()=>{
 const f=await checked30();assert.match(await f.voice(align30),/Minimum rechecks, 1.*sample 3/i);assert.deepEqual(f.calls,[]);
 f.time(97000);assert.match(await f.voice('Check alignment progress'),/Minimum rechecks, 2.*sample 3 then sample 1/i);f.live.dispose();
});
test('Guide a single live recheck, then recompute from the observed completion time',async()=>{
 const f=await checked30();await f.voice(align30);await f.voice('Open alignment chart');assert.equal(f.calls[0].market,'xag');
 f.time(99000);Object.assign(f.state,{market:'silver',indicators:['EMA 20','ATR 5','SMA 10']});
 await f.voice('Recheck verified charts');assert.match(await f.voice('Check alignment progress'),/within the requested window.*9 seconds/i);f.live.dispose();
});
test('Report an infeasible synchronization window without starting navigation',async()=>{
 const f=await checked30();assert.match(await f.voice('Align verified charts within 2 seconds at 4 seconds per chart'),/at least 4 seconds/);
 await f.voice('Open alignment chart');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Treat a known reversion as requiring a fresh check even when all timestamps qualify',async()=>{
 const f=await checked30();f.state.indicators=[];await f.voice('Recheck verified charts');
 assert.match(await f.voice('Align verified charts within 40 seconds at 4 seconds per chart'),/Minimum rechecks, 1.*sample 1.*mismatches/i);f.live.dispose();
});
test('A changed optional study prevents a fresh alignment claim without failing the required goal',async()=>{
 const f=await checked30();f.state.indicators.push('WMA 5');await f.voice('Recheck verified charts');
 assert.match(await f.voice('Align verified charts within 40 seconds at 4 seconds per chart'),/sample 1.*mismatches/i);
 assert.match(await f.voice('Resume market review'),/All selected charts checked/i);f.live.dispose();
});
test('Detect unannounced drift during alignment and mark historical comparisons',async()=>{
 const f=await checked30();f.state.indicators.push('WMA 5');
 assert.match(await f.voice('Align verified charts within 40 seconds at 4 seconds per chart'),/sample 1.*mismatches/i);
 assert.match(await f.voice('Compare verified charts'),/samples 1.*historical comparison/i);f.live.dispose();
});
test('Accept reviewed optional changes into a comparison without changing the original chart sample or editing indicators',async()=>{
 const f=await checked30();f.state.indicators=['EMA 20','SMA 10','ATR 5'];
 await f.voice('Recheck verified charts');assert.match(await f.voice('Accept checked changes'),/Updated sample 1/i);
 assert.match(await f.voice('Compare verified charts'),/Shared beyond the goal, sma 600 minutes, atr 300 minutes/i);
 assert.match(await f.voice('Align verified charts within 40 seconds at 4 seconds per chart'),/within the requested window/);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Prevent accepting unreviewed changes or dropping required studies',async()=>{
 const f=await checked30();f.state.indicators.push('WMA 5');await f.voice('Recheck verified charts');f.state.indicators.push('ATR 7');
 assert.match(await f.voice('Accept checked changes'),/Recheck and review/);f.state.indicators=['ATR 7'];await f.voice('Recheck verified charts');
 assert.match(await f.voice('Accept checked changes'),/Restore required settings first.*ema 20/i);f.live.dispose();
});
test('Undo a comparison update including its timestamp while leaving the live chart untouched',async()=>{
 const f=await checked30();f.state.indicators=['EMA 20'];await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 f.time(98000);await f.voice('Undo checked changes');assert.match(await f.voice('Audit verified charts'),/sample 1.*checked 8 seconds ago/i);
 assert.match(await f.voice('Compare verified charts'),/historical comparison.*rsi 840/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('An unreadable focused chart cannot be declared aligned',async()=>{
 const f=await checked30();f.state.indicators=null;assert.match(await f.voice('Align verified charts within 40 seconds at 4 seconds per chart'),/cannot verify/i);f.live.dispose();
});
test('A different observed intermediate state invalidates the prior change review even after values return',async()=>{
 const f=await checked30();f.state.indicators.push('WMA 5');await f.voice('Recheck verified charts');
 f.state.indicators.pop();await f.voice('Audit verified charts');f.state.indicators.push('WMA 5');
 assert.match(await f.voice('Accept checked changes'),/Recheck and review/);f.live.dispose();
});
async function transfer30(){
 const f=await checked30();Object.assign(f.state,{market:'oil',frame:'30m',indicators:[]});return f;
}
const share30='Preview aligned shared transfer within 20 seconds';
test('Transfer only durations shared at verification and skip existing indicators',async()=>{
 const f=await transfer30();f.state.indicators=['EMA 40'];assert.match(await f.voice('Check aligned shared transfer within 20 seconds'),/2 verified markets agree.*add sma 20.*5 seconds/i);
 await f.voice(share30);assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20]);f.live.dispose();
});
test('Limit transfer to the original goal even if other verified settings agree',async()=>{
 const f=await transfer30();await f.voice('Preview aligned goal transfer within 20 seconds');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40]);f.live.dispose();
});
test('Prevent an alternate interval on the destination market from contributing independent support',async()=>{
 const f=await transfer30();f.state.market='gold';assert.match(await f.voice(share30),/two verified markets other than/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Expire an aligned transfer at approval without silently dropping the earliest check',async()=>{
 const f=await transfer30();await f.voice(share30);assert.equal(f.asked.length,1);f.time(101000);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice(share30),/Recheck samples 3/i);f.live.dispose();
});
test('Prevent partial transfer when a shared duration cannot be represented',async()=>{
 const f=await transfer30();f.state.frame='4h';assert.match(await f.voice(share30),/Cannot represent sma 600.*No partial/i);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Changing a source after preview withdraws transfer eligibility even after returning to the destination',async()=>{
 const f=await transfer30();await f.voice(share30);Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20']});await f.voice('Recheck verified charts');
 Object.assign(f.state,{market:'oil',frame:'30m',indicators:[]});await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reject destination changes before approval',async()=>{
 const f=await transfer30();await f.voice(share30);f.state.indicators.push('EMA 40');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Audit a partial transfer and retry only the missing additions after separate approval',async()=>{
 const f=await transfer30();await f.voice(share30);await f.voice('Apply chart setup');f.state.indicators=['EMA 40'];
 assert.match(await f.voice('Verify aligned transfer'),/Missing additions, sma 20.*retained.*current/i);
 await f.voice('Retry aligned transfer');assert.equal(f.calls.filter(x=>x.do==='ind').length,2);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,20,20]);
 f.state.indicators.push('SMA 20');assert.match(await f.voice('Verify aligned transfer'),/All requested additions visible/i);f.live.dispose();
});
test('Do not confuse a completed transfer with fresh evidence or overwrite lost settings',async()=>{
 const f=await transfer30();f.state.indicators=['WMA 9'];await f.voice(share30);await f.voice('Apply chart setup');f.time(103000);
 f.state.indicators=['EMA 40','SMA 20'];assert.match(await f.voice('Verify aligned transfer'),/All requested additions visible.*lost, wma 9.*samples 3/i);
 assert.match(await f.voice('Retry aligned transfer'),/Resolve the change/i);f.live.dispose();
});
test('Recover an expired transfer through an exact source recheck and a guarded return to the original target',async()=>{
 const f=await transfer30();await f.voice(share30);f.time(103000);assert.match(await f.voice('Retry aligned transfer'),/Check samples 3/);
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20','SMA 10','ATR 5']});await f.voice('Recheck verified charts');
 await f.voice('Return to aligned transfer');assert.equal(f.calls.at(-1).market,'wtico');
 Object.assign(f.state,{market:'oil',frame:'30m',indicators:['EMA 40']});await f.voice('Retry aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20]);f.live.dispose();
});
test('Cancel a transfer without clearing the verified market comparisons',async()=>{
 const f=await transfer30();await f.voice(share30);await f.voice('Cancel aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls,[]);assert.match(await f.voice('Compare verified charts'),/sma 600 minutes/i);f.live.dispose();
});
test('Retry protects new unrelated studies and rejects a chart changed before approval',async()=>{
 const f=await transfer30();await f.voice(share30);f.state.indicators=['EMA 40','WMA 8'];await f.voice('Retry aligned transfer');
 f.state.indicators.pop();await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Verify aligned transfer'),/lost, wma 8/i);f.live.dispose();
});
async function revised30(studies,destination=[]){
 const f=await transfer30();await f.voice(share30);
 Object.assign(f.state,{market:'gold',frame:'1h',indicators:studies});
 await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 Object.assign(f.state,{market:'oil',frame:'30m',indicators:destination});return f;
}
test('Explain newly shared periods and unsupported pending additions separately',async()=>{
 const f=await revised30(['EMA 20','ATR 5']);assert.match(await f.voice('Reassess aligned transfer'),/missing, ema 40.*before adding, sma 20.*outside this request, 1/i);
 assert.match(await f.voice('Renew aligned transfer'),/Lost support for sma 20/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Renew after a nonessential change without expanding the approved scope or inheriting approval',async()=>{
 const f=await revised30(['EMA 20','SMA 10','ATR 5']);await f.voice('Renew aligned transfer');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Retry aligned transfer');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,20]);f.live.dispose();
});
test('Explicitly narrow an unsupported transfer while protecting settings already present',async()=>{
 const f=await revised30(['EMA 20'],['SMA 20']);assert.match(await f.voice('Reassess aligned transfer'),/visible without full support, sma 20/i);
 assert.match(await f.voice('Narrow aligned transfer'),/Omitted, sma 20/i);await f.voice('Retry aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40]);f.state.indicators=['EMA 40'];
 assert.match(await f.voice('Verify aligned transfer'),/lost, sma 20/i);f.live.dispose();
});
test('Do not silently discard an expired source when narrowing the requested work',async()=>{
 const f=await revised30(['EMA 20']);f.time(104000);assert.match(await f.voice('Narrow aligned transfer'),/Recheck samples 3/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
const refresh30='Plan transfer refresh at 4 seconds per chart with 6 seconds to finish';
test('Reserve completion time and avoid a second visit when one observation still lasts',async()=>{
 const f=await transfer30();await f.voice(share30);
 assert.match(await f.voice(refresh30),/Recheck sample 3\. Finish allowance 6 seconds.*margin 5 seconds/i);
 assert.deepEqual(f.calls,[]);await f.voice('Open transfer source');assert.equal(f.calls[0].market,'xag');
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20','SMA 10','ATR 5']});f.time(99000);await f.voice('Recheck verified charts');
 assert.match(await f.voice('Check transfer refresh'),/No visits needed.*Return to oil.*margin.*5 seconds/i);
 await f.voice('Return to aligned transfer');assert.equal(f.calls.at(-1).market,'wtico');f.live.dispose();
});
test('Recompute a cascading second expiry after a delay without automatic navigation',async()=>{
 const f=await transfer30();await f.voice(share30);await f.voice(refresh30);f.time(101000);
 assert.match(await f.voice('Check transfer refresh'),/sample 3 then sample 1.*margin 10 seconds/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Identify when a finish allowance makes evidence renewal impossible',async()=>{
 const f=await transfer30();await f.voice(share30);assert.match(await f.voice('Plan transfer refresh at 12 seconds per chart with 10 seconds to finish'),/window of at least 22 seconds/i);
 await f.voice('Open transfer source');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Detect review lifetime exhaustion independently of source age',async()=>{
 const f=await transfer30();await f.voice(share30);f.time(190000);assert.match(await f.voice(refresh30),/Review time would expire/i);f.live.dispose();
});
test('Direct a changed source to reassessment even when its timestamp is fresh',async()=>{
 const f=await revised30(['EMA 20']);assert.match(await f.voice('Plan transfer refresh at 2 seconds per chart with 2 seconds to finish'),/Source settings changed.*Reassess/i);f.live.dispose();
});
test('Show only useful finish windows and keep the existing transfer plan untouched',async()=>{
 const f=await transfer30();await f.voice(share30);await f.voice(refresh30);
 assert.match(await f.voice('Compare transfer windows at 4 seconds per chart'),/0 visits, 5 seconds.*1 visit, 11 seconds.*2 visits, 16 seconds/i);
 assert.match(await f.voice('Check transfer refresh'),/Finish allowance 6 seconds/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Select maximum approval time without opening charts until requested',async()=>{
 const f=await transfer30();await f.voice(share30);assert.match(await f.voice('Maximize transfer windows at 4 seconds per chart'),/sample 3 then sample 1.*allowance 16 seconds/i);
 assert.deepEqual(f.calls,[]);await f.voice('Open transfer source');assert.equal(f.calls[0].market,'xag');f.live.dispose();
});
test('Prefer zero visits if another visit would reduce the approval window',async()=>{
 const f=await transfer30();await f.voice(share30);assert.match(await f.voice('Maximize transfer windows at 19 seconds per chart'),/No visits needed.*allowance 5 seconds/i);f.live.dispose();
});
test('Honor the strict review expiry when computing whole seconds available',async()=>{
 const f=await transfer30();await f.voice(share30);f.time(190000);assert.match(await f.voice('Maximize transfer windows at 4 seconds per chart'),/allowance 1 second/i);
 f.time(191000);assert.match(await f.voice('Compare transfer windows at 4 seconds per chart'),/No whole second/i);f.live.dispose();
});
test('Report the true minimum evidence window when the cheapest remedy needs no visit',async()=>{
 const f=await transfer30();await f.voice(share30);
 assert.match(await f.voice('Plan transfer refresh at 30 seconds per chart with 9 seconds to finish'),/at least 24 seconds for 0 rechecks/i);f.live.dispose();
});
async function partial30(){
 const f=await transfer30();f.state.indicators=['WMA 9'];await f.voice(share30);await f.voice('Apply chart setup');
 f.calls.length=0;f.state.indicators=['EMA 40','SMA 14','ATR 6'];return f;
}
test('Diagnose a wrong period separately from an unrelated addition and recommend recovery based on freshness',async()=>{
 const f=await partial30();assert.match(await f.voice('Diagnose aligned transfer'),/missing study types, sma 14.*unrelated changes, atr 6.*preview a repair/i);
 f.time(110000);assert.match(await f.voice('Diagnose aligned transfer'),/restore earlier indicators separately/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Restore only destination history when stale sources prevent a combined transfer',async()=>{
 const f=await partial30();f.time(110000);assert.match(await f.voice('Repair aligned transfer'),/No combined preview/);
 await f.voice('Restore baseline for aligned transfer');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9]);f.state.indicators.push('WMA 9');
 assert.match(await f.voice('Verify aligned transfer'),/Missing additions, sma 20.*retained.*no longer match/i);f.live.dispose();
});
test('Repair only the lost baseline and remaining additions without overwriting alternative periods',async()=>{
 const f=await partial30();await f.voice('Repair aligned transfer');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9,20]);f.state.indicators.push('WMA 9','SMA 20');
 assert.match(await f.voice('Verify aligned transfer'),/All requested additions visible.*retained.*still current/i);f.live.dispose();
});
test('Combined approval expires with evidence even when baseline restoration alone would be safe',async()=>{
 const f=await partial30();await f.voice('Repair aligned transfer');f.time(110000);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Manual destination edits invalidate pending local restoration',async()=>{
 const f=await partial30();await f.voice('Restore baseline for aligned transfer');f.state.indicators.push('WMA 9');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function changedPeriod30(before=['WMA 9'],after=['WMA 12']){
 const f=await transfer30();f.state.indicators=before;await f.voice(share30);f.state.indicators=after;return f;
}
test('Recognize a likely period replacement and keep it only after review',async()=>{
 const f=await changedPeriod30();assert.match(await f.voice('Review transfer replacements'),/wma 9 to wma 12/i);
 await f.voice('Accept transfer replacements');await f.voice('Retry aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,20]);f.live.dispose();
});
test('Do not guess which of multiple periods the user intended',async()=>{
 const f=await changedPeriod30(['WMA 9','WMA 15']);assert.match(await f.voice('Review transfer replacements'),/Ambiguous periods for wma/i);
 assert.match(await f.voice('Accept transfer replacements'),/No changes accepted/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Preserve an existing goal match and a shared period that was already on the destination',async()=>{
 for(const [before,after] of [['EMA 40','EMA 41'],['SMA 20','SMA 22']]){
 const f=await changedPeriod30([before],[after]);assert.match(await f.voice('Review transfer replacements'),/replacements, none.*Protected losses, (ema 40|sma 20)/i);
 assert.match(await f.voice('Retry aligned transfer'),/Earlier indicators lost/);f.live.dispose();}
});
test('Refuse a changed replacement proposal and undo accepted expectations without editing the chart',async()=>{
 const f=await changedPeriod30();await f.voice('Review transfer replacements');f.state.indicators=['WMA 13'];
 assert.match(await f.voice('Accept transfer replacements'),/No changes accepted/i);await f.voice('Review transfer replacements');await f.voice('Accept transfer replacements');
 await f.voice('Retry aligned transfer');await f.voice('Undo transfer replacements');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Verify aligned transfer'),/Earlier indicators lost, wma 9/i);f.live.dispose();
});
test('Maximize compatible replacements before minimizing movement, without greedy collisions',async()=>{
 const f=await changedPeriod30(['WMA 10','WMA 13'],['WMA 12','WMA 7']);
 assert.match(await f.voice('Match transfer replacements within 3 bars'),/wma 10 to wma 7, wma 13 to wma 12.*missing, none/i);
 await f.voice('Accept transfer replacements');await f.voice('Retry aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,20]);f.live.dispose();
});
test('Prefer the closest compatible setting and preserve unmatched losses and required periods',async()=>{
 const f=await changedPeriod30(['WMA 10','WMA 13','SMA 20'],['WMA 12','SMA 21']);
 assert.match(await f.voice('Match transfer replacements within 4 bars'),/wma 13 to wma 12.*missing, wma 10, sma 20/i);
 await f.voice('Accept transfer replacements');assert.match(await f.voice('Verify aligned transfer'),/lost, wma 10, sma 20/i);f.live.dispose();
});
test('Resolve symmetric matches explicitly and retain the remaining requirement',async()=>{
 const f=await changedPeriod30(['WMA 10','WMA 14'],['WMA 12']);
 assert.match(await f.voice('Match transfer replacements within 2 bars'),/2 equally close/i);
 assert.match(await f.voice('Accept transfer replacements'),/No changes accepted/i);
 assert.match(await f.voice('Choose replacement match 2'),/wma 10 to wma 12.*wma 14/i);
 await f.voice('Accept transfer replacements');assert.match(await f.voice('Verify aligned transfer'),/lost, wma 14/i);f.live.dispose();
});
test('Discard stale matches and prevent approval outside the requested distance',async()=>{
 const f=await changedPeriod30(['WMA 10','WMA 14'],['WMA 12']);await f.voice('Match transfer replacements within 2 bars');f.state.indicators=['WMA 19'];
 assert.match(await f.voice('Choose replacement match 1'),/calculate again/i);assert.match(await f.voice('Match transfer replacements within 2 bars'),/No optional/);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function ties30(){
 const f=await changedPeriod30(['WMA 10','WMA 14','ATR 4','ATR 8'],['WMA 12','ATR 6']);
 assert.match(await f.voice('Match transfer replacements within 2 bars'),/4 equally close/);return f;
}
test('Find a balanced question across independent ties',async()=>{
 const f=await ties30();assert.match(await f.voice('Ask about replacement matches'),/Including leaves 2.*excluding leaves 2/i);f.live.dispose();
});
test('Resolve two uncertainties without editing the chart or silently accepting',async()=>{
 const f=await ties30();await f.voice('Ask about replacement matches');
 assert.match(await f.voice('Include replacement pair'),/2 matches remain/);
 assert.match(await f.voice('Include replacement pair'),/first/i);
 await f.voice('Ask about replacement matches');assert.match(await f.voice('Exclude replacement pair'),/Proposed.*Still missing/i);
 assert.deepEqual(f.calls,[]);assert.match(await f.voice('Accept transfer replacements'),/accepted|updated|requirements/i);f.live.dispose();
});
test('Backtrack from a unique answer and revoke the pending proposal',async()=>{
 const f=await ties30();for(let i=0;i<2;i++){await f.voice('Ask about replacement matches');await f.voice('Exclude replacement pair')}
 assert.match(await f.voice('Undo replacement answer'),/2 matches restored/);
 assert.match(await f.voice('Accept transfer replacements'),/No changes accepted/);
 assert.match(await f.voice('Undo replacement answer'),/4 matches restored/);f.live.dispose();
});
test('Separate inevitable losses from contingent ones and invalidate on chart changes',async()=>{
 const f=await changedPeriod30(['WMA 10','WMA 14','ATR 4','SMA 25'],['WMA 12','ATR 6']);
 await f.voice('Match transfer replacements within 2 bars');
 assert.match(await f.voice('Compare replacement outcomes'),/atr 4 to atr 6.*always missing, sma 25.*choice, wma/i);
 await f.voice('Ask about replacement matches');f.state.indicators=['WMA 19'];
 assert.match(await f.voice('Exclude replacement pair'),/calculate matches again/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
const longBaseline30=Array.from({length:8},(_,i)=>'WMA '+(i+10));
test('Forecast recovery across approval limits without editing the destination',async()=>{
 const f=await changedPeriod30(longBaseline30,[]);
 assert.match(await f.voice('Plan recovery for aligned transfer'),/First preview.*wma 16\. Later, wma 17, ema 40, sma 20/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recompute the second approved stage after a partial first stage and manual correction',async()=>{
 const f=await changedPeriod30(longBaseline30,[]);await f.voice('Stage recovery for aligned transfer');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[10,11,12,13,14,15,16]);
 f.state.indicators=[...longBaseline30.slice(0,6),'SMA 20'];f.calls.length=0;
 await f.voice('Stage recovery for aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[16,17,40]);f.live.dispose();
});
test('Prioritize previously shared settings when new indicators crowd out an expired transfer',async()=>{
 const f=await changedPeriod30([...longBaseline30,'EMA 40'],['ATR 5','ATR 6','ATR 7','ATR 8','ATR 9']);f.time(101000);
 assert.match(await f.voice('Plan recovery for aligned transfer'),/first preview, ema 40.*3 baseline settings.*refreshed/i);
 await f.voice('Stage recovery for aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,10,11,12,13,14]);f.live.dispose();
});
test('Distinguish partial stage results from unrelated changes and losses',async()=>{
 const f=await changedPeriod30(['ATR 7','WMA 10'],['ATR 7']);await f.voice('Stage recovery for aligned transfer');await f.voice('Apply chart setup');
 f.state.indicators=['WMA 10','RSI 14'];
 assert.match(await f.voice('Audit stage for aligned transfer'),/visible, wma 10.*outstanding, ema 40, sma 20.*disappeared, atr 7.*other additions, rsi 14/i);f.live.dispose();
});
test('Isolate a single gap after partial recovery and reject stale subsequent additions',async()=>{
 const f=await changedPeriod30();await f.voice('Stage recovery for aligned transfer');f.state.indicators.push('WMA 9');
 await f.voice('Isolate gap for aligned transfer');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40]);
 f.state.indicators.push('EMA 40');f.time(101000);assert.match(await f.voice('Isolate gap for aligned transfer'),/recheck/i);f.live.dispose();
});
test('Dismiss just the staged approval and preserve the underlying recovery plan',async()=>{
 const f=await changedPeriod30();await f.voice('Stage recovery for aligned transfer');
 assert.match(await f.voice('Cancel stage for aligned transfer'),/Transfer retained/i);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 assert.match(await f.voice('Plan recovery for aligned transfer'),/wma 9/i);f.live.dispose();
});
test('A changed stage observed during audit cannot revive its approval after the chart reverts',async()=>{
 const f=await changedPeriod30();await f.voice('Stage recovery for aligned transfer');f.state.indicators.push('RSI 14');
 await f.voice('Audit stage for aligned transfer');f.state.indicators.pop();await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
