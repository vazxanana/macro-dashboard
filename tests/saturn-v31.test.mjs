import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk31(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks31,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
const Tasks31=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function grid31(commands=[],opts={}){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},desk:s=>{calls.push(s);return 'OK'}};
 const f=await talk31(false,{ask:async (q,check)=>{const steps=Tasks31.plan(q),r=await (check?Tasks31.runVoicePreview(steps,env,check):Tasks31.run(steps,env));assert.ok(r.ok,r.text);return r.text},...opts});
 for(const q of ['Start voice setup for gold one hour','Add EMA 20',...commands])await f.voice(q);
 const apply=async(expected,tail='')=>{
  assert.deepEqual(f.asked,[]);await f.voice('Preview voice comparison'+tail);assert.equal(f.asked.length,1);
  assert.deepEqual(calls,[]);await f.voice('Apply chart setup');
  assert.deepEqual(calls.filter(s=>s.do==='ind').map(s=>[s.market,s.frame,s.list[0].n]),expected);f.live.dispose();
 };
 return {...f,calls,apply};
}
async function timed31(){
 let now=0;const state={ready:true,market:'gold',frame:'1h',indicators:['EMA 20']};
 const f=await grid31(['Save voice study goal','Discard voice setup','Sample current chart'],{chartState:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 const add=async(t,market,frame,indicators)=>{now=t;Object.assign(state,{market,frame,indicators});await f.voice('Sample current chart')};
 await add(40000,'gold','30m',[]);await add(60000,'silver','1h',['EMA 20']);await add(70000,'silver','30m',[]);now=80000;
 return {...f,state,time:t=>now=t};
}
async function pace31(){
 const f=await timed31();Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20']});
 await f.voice('Plan uniform market review');await f.voice('Choose market review 1');return f;
}
async function checked31(){
 const f=await pace31();f.state.indicators.push('SMA 10','ATR 5');await f.voice('Verify market review');
 f.time(90000);Object.assign(f.state,{market:'gold',frame:'1h',indicators:['EMA 20','SMA 10','RSI 14']});await f.voice('Verify market review');f.time(95000);return f;
}
async function transfer31(){
 const f=await checked31();Object.assign(f.state,{market:'oil',frame:'30m',indicators:[]});return f;
}
const shared31='Preview aligned shared transfer within 20 seconds';
test('Refuse an incomplete indicator snapshot with a missing array entry',async()=>{
 const f=await transfer31();f.state.indicators=['EMA 40',,'ATR 5'];
 assert.match(await f.voice(shared31),/indicator list/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Count duplicate indicators against physical transfer capacity',async()=>{
 const f=await transfer31();f.state.indicators=Array(10).fill('ATR 5');
 assert.match(await f.voice(shared31),/capacity/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Changing which study is duplicated invalidates approval even at constant occupancy',async()=>{
 const f=await transfer31();f.state.indicators=['ATR 5','ATR 5','RSI 14'];await f.voice(shared31);
 f.state.indicators=['ATR 5','RSI 14','RSI 14'];await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Validate canonical intervals in one lookup and still check aliases',async()=>{
 let calls=0;const state={ready:true,market:'gold',frame:'4h',indicators:['EMA 20']};
 const f=await grid31(['Discard voice setup'],{chartState:()=>state,setup:w=>{w.AureumPetTasks={...Tasks31,handoffTarget(...args){calls++;return Tasks31.handoffTarget(...args)}}}});
 calls=0;assert.match(await f.voice('Sample current chart'),/gold 4 hours/i);assert.equal(calls,1);
 state.frame='1H';assert.match(await f.voice('Sample current chart'),/gold 1 hour/i);f.live.dispose();
});
async function copies31(indicators){
 const state={ready:true,market:'gold',frame:'1h',indicators};
 const f=await grid31(['Save voice study goal','Discard voice setup'],{chartState:()=>state});
 return {...f,state};
}
test('Report actual occupied and remaining chart slots for repeated settings',async()=>{
 const f=await copies31(['ATR 5','ATR 5','EMA 20']);
 assert.match(await f.voice('Sample current chart'),/3 indicators.*2 distinct settings.*8 free slots/i);f.live.dispose();
});
test('Inspect copy changes even when the same settings and same number of slots remain',async()=>{
 const f=await copies31(['ATR 5','ATR 5','EMA 20']);await f.voice('Sample current chart');
 f.state.indicators=['EMA 20','ATR 5','EMA 20'];
 assert.match(await f.voice('Inspect chart sample 1'),/atr 5 from 2 to 1.*ema 20 from 1 to 2/i);f.live.dispose();
});
test('Exclude full charts after undoing a refresh and choose a feasible alternative',async()=>{
 const f=await copies31(Array(11).fill('ATR 5'));await f.voice('Sample current chart');
 f.state.indicators=[];await f.voice('Refresh chart sample 1');await f.voice('Undo refresh of chart sample 1');
 Object.assign(f.state,{market:'silver',indicators:['EMA 20']});await f.voice('Sample current chart');
 assert.match(await f.voice('Plan market review'),/limits for gold/i);
 Object.assign(f.state,{market:'gold',frame:'30m',indicators:[]});await f.voice('Sample current chart');
 assert.match(await f.voice('Plan market review'),/sample 3 needs 1/i);f.live.dispose();
});
test('Revalidate strategy and pending market approval after a copy is added',async()=>{
 const f=await copies31(['EMA 20']);await f.voice('Sample current chart');
 Object.assign(f.state,{market:'silver',indicators:['ATR 5']});await f.voice('Sample current chart');
 await f.voice('Compare market review strategies');f.state.indicators.push('ATR 5');
 assert.match(await f.voice('Choose market strategy 1'),/compare strategies again/i);
 await f.voice('Plan market review');await f.voice('Choose market review 1');await f.voice('Preview market review');
 assert.equal(f.asked.length,1);f.state.indicators.push('ATR 5');await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function reserve31(){
 const f=await copies31(['EMA 20',...Array(9).fill('ATR 5')]);
 await f.voice('Sample current chart');Object.assign(f.state,{frame:'30m',indicators:[]});await f.voice('Sample current chart');
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20']});await f.voice('Sample current chart');return f;
}
const compare31='Compare market review strategies keeping 2 free slots';
test('Consider room for future work before discarding higher-cost strategies',async()=>{
 const f=await reserve31();assert.match(await f.voice(compare31),/samples 2 and 3.*1 addition/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Find the minimum additional budget needed to keep room on every market',async()=>{
 const f=await reserve31();assert.match(await f.voice('Compare market review strategies with 0 additions keeping 2 free slots'),/at most 1 free.*raise the allowance by 1/i);f.live.dispose();
});
test('Do not offer a crowded replacement after selecting a roomier strategy',async()=>{
 const f=await reserve31();await f.voice(compare31);await f.voice('Choose market strategy 1');await f.voice('Verify market review');
 assert.match(await f.voice('Find market review alternatives'),/no other current/i);f.live.dispose();
});
test('Pause verification and recovery if a manual change consumes the reserve',async()=>{
 const f=await reserve31();await f.voice(compare31);await f.voice('Choose market strategy 1');f.state.indicators.push(...Array(9).fill('ATR 5'));
 assert.match(await f.voice('Verify market review'),/need 1 more free/i);
 assert.match(await f.voice('Accept changes for market review'),/free slot requirement/i);
 f.state.indicators.pop();assert.match(await f.voice('Verify market review'),/Next chart/i);f.live.dispose();
});
async function verified31(){
 const f=await reserve31();await f.voice(compare31);await f.voice('Choose market strategy 1');await f.voice('Verify market review');
 Object.assign(f.state,{market:'gold',frame:'30m',indicators:['EMA 40','ATR 5','ATR 5']});await f.voice('Verify market review');return f;
}
test('Find the limiting market and safe common expansion after reserving space',async()=>{
 const f=await verified31();assert.match(await f.voice('Check verified capacity'),/sample 3 has 10.*sample 2 has 8.*limiting samples, 2.*reserving 2, 6 more/i);f.live.dispose();
});
test('Copy-only drift prevents renewing a stale transfer source',async()=>{
 const f=await verified31();f.state.indicators.pop();
 assert.match(await f.voice('Recheck verified charts'),/copies changed.*3 to 2/i);
 assert.match(await f.voice('Check verified capacity'),/historical.*recheck samples 2/i);
 Object.assign(f.state,{market:'oil',indicators:[]});assert.match(await f.voice(shared31),/recheck samples 2/i);f.live.dispose();
});
test('Bind acceptance to exact multiplicities and restore prior occupancy on undo',async()=>{
 const f=await verified31();f.state.indicators.pop();await f.voice('Recheck verified charts');
 f.state.indicators.push('EMA 40');assert.match(await f.voice('Accept checked changes'),/recheck and review/i);
 f.state.indicators.pop();await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 assert.match(await f.voice('Check verified capacity'),/sample 2 has 9/i);
 await f.voice('Undo checked changes');assert.match(await f.voice('Check verified capacity'),/sample 2 has 8.*historical/i);f.live.dispose();
});
test('Prevent accepting a post-verification reserve breach and recover on exact restoration',async()=>{
 const f=await verified31();f.state.indicators.push(...Array(7).fill('ATR 5'));
 assert.match(await f.voice('Recheck verified charts'),/reserve shortfall.*free 1/i);
 assert.match(await f.voice('Accept checked changes'),/reserve shortfall/i);
 f.state.indicators.length=3;assert.match(await f.voice('Recheck verified charts'),/check time updated/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
const extend31='Plan verified extension RSI 420 minutes';
test('Convert one duration across checked intervals and skip present settings',async()=>{
 const f=await verified31();assert.match(await f.voice(extend31),/sample 2, add rsi 14.*sample 3, add rsi 7/i);
 await f.voice('Cancel verified extension');assert.match(await f.voice('Plan verified extension ATR 150 minutes'),/sample 3 needs a different interval/i);
 assert.match(await f.voice('Plan verified extension EMA 1200 minutes'),/already present/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Check every destination before offering an extension under a shared budget',async()=>{
 const f=await reserve31();await f.voice('Compare market review strategies with 1 addition keeping 2 free slots');await f.voice('Choose market strategy 1');await f.voice('Verify market review');
 Object.assign(f.state,{market:'gold',frame:'30m',indicators:['EMA 40',...Array(8).fill('ATR 5')]});await f.voice('Verify market review');
 assert.match(await f.voice(extend31),/sample 2 needs one more slot.*short by 2/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Navigate and extend both markets with separate approvals and verification',async()=>{
 const f=await verified31();await f.voice(extend31);await f.voice('Preview verified extension');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');f.state.indicators.push('RSI 14');
 assert.match(await f.voice('Check extension result'),/next sample 3/i);await f.voice('Open verified extension');assert.equal(f.calls.at(-1).market,'xag');
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20']});await f.voice('Preview verified extension');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,7]);f.state.indicators.push('RSI 7');
 assert.match(await f.voice('Check extension result'),/all markets/i);assert.match(await f.voice('Compare verified charts'),/rsi 420 minutes/i);f.live.dispose();
});
test('Block a changed chart, reject partial restoration and cancel a pending extension',async()=>{
 const f=await verified31();await f.voice(extend31);await f.voice('Preview verified extension');f.state.indicators.pop();
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.state.indicators.push('RSI 14');
 assert.match(await f.voice('Check extension result'),/paused/i);await f.voice('Cancel verified extension');
 assert.match(await f.voice('Preview verified extension'),/plan a verified/i);f.live.dispose();
});
test('Show both equally near exact conversions without choosing for the user',async()=>{
 const f=await verified31();assert.match(await f.voice('Compare extension RSI 450 minutes within 30 minutes'),/420 minutes, off by 30, 2 additions.*480 minutes, off by 30, 2 additions/i);
 assert.match(await f.voice('Preview verified extension'),/plan a verified/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Separate whole period tolerance failures from capacity and clamp maximum periods',async()=>{
 const f=await verified31();assert.match(await f.voice('Compare extension RSI 450 minutes within 29 minutes'),/increment 60 minutes.*maximum 29940/i);
 assert.match(await f.voice('Compare extension RSI 30000 minutes within 100 minutes'),/29940 minutes, off by 60/i);f.live.dispose();
});
test('Expose cheaper reuse tradeoffs and apply only the explicitly chosen approximate period',async()=>{
 const f=await verified31();assert.match(await f.voice('Compare extension EMA 1100 minutes within 120 minutes'),/1080 minutes, off by 20, 2 additions.*1200 minutes, off by 100, 0 additions/i);
 assert.match(await f.voice('Choose extension option 1'),/ema 36.*ema 18/i);assert.deepEqual(f.calls,[]);
 await f.voice('Preview verified extension');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[36]);f.live.dispose();
});
test('Invalidate numbered options after accepting a different layout',async()=>{
 const f=await verified31();await f.voice('Compare extension RSI 450 minutes within 30 minutes');f.state.indicators.push('RSI 14');
 await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 assert.match(await f.voice('Choose extension option 2'),/compare extension options again/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Resume an interrupted extension without repeating the completed market',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.push('RSI 14');await f.voice('Check extension result');
 assert.match(await f.voice('Resume verified extension'),/rsi 420 minutes.*verified during extension, 2.*remaining samples, 3.*return to silver/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Diagnose multiplicities independently of the requested addition',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.pop();f.state.indicators.push('RSI 14','RSI 14','ATR 9');
 assert.match(await f.voice('Diagnose verified extension'),/visible, rsi 14.*lost copies, atr 5.*unexpected additions, atr 9, rsi 14/i);
 assert.match(await f.voice('Postpone verified extension'),/verify the current settings/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Postpone an extension without leaving an approval active and navigate to the alternative',async()=>{
 const f=await verified31();await f.voice(extend31);await f.voice('Preview verified extension');
 assert.match(await f.voice('Postpone verified extension'),/next sample 3/i);await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);
 await f.voice('Open verified extension');assert.equal(f.calls.at(-1).market,'xag');f.live.dispose();
});
test('Reverse an extension postponement without reviving completed work',async()=>{
 const f=await verified31();await f.voice(extend31);await f.voice('Postpone verified extension');
 assert.match(await f.voice('Undo postponement for verified extension'),/next sample 2/i);
 await f.voice('Postpone verified extension');Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20','RSI 7']});
 await f.voice('Check extension result');assert.match(await f.voice('Undo postponement for verified extension'),/no pending/i);f.live.dispose();
});
test('Repair a missing required setting and the planned addition with one guarded approval',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.shift();
 await f.voice('Repair verified extension');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40,14]);
 f.state.indicators.push('EMA 40','RSI 14');assert.match(await f.voice('Check extension result'),/next sample 3/i);f.live.dispose();
});
test('Avoid reapplying the visible extension while restoring missing baseline settings',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators[0]='RSI 14';
 await f.voice('Repair verified extension');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[40]);f.live.dispose();
});
test('Refuse duplicate repair and invalidate repair on intervening edits',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.pop();
 assert.match(await f.voice('Repair verified extension'),/repeated copies manually, atr 5/i);
 f.state.indicators=['ATR 5','ATR 5'];await f.voice('Repair verified extension');f.state.indicators.push('EMA 40');
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Preserve the remaining market budget before repairing an extension',async()=>{
 const f=await reserve31();await f.voice('Compare market review strategies with 3 additions keeping 2 free slots');await f.voice('Choose market strategy 1');await f.voice('Verify market review');
 Object.assign(f.state,{market:'gold',frame:'30m',indicators:['EMA 40']});await f.voice('Verify market review');
 await f.voice(extend31);f.state.indicators=[];assert.match(await f.voice('Repair verified extension'),/needs 1 more addition.*remaining visits/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function paceExtension31(){
 const f=await checked31();await f.voice(extend31);return f;
}
const estimate31='Estimate extension at 15 seconds per chart plus 5 seconds per addition';
test('Forecast the first visit at risk including the exact expiry boundary',async()=>{
 const f=await paceExtension31();assert.match(await f.voice(estimate31),/remaining 40 seconds.*margin 65 seconds/i);
 f.time(160000);assert.match(await f.voice('Check extension pace'),/sample 3 risks expiry.*more than 0 seconds/i);f.live.dispose();
});
test('Learn from a verified visit and discount paused time while the deadline continues',async()=>{
 const f=await paceExtension31();await f.voice(estimate31);await f.voice('Learn extension pace');
 f.time(100000);await f.voice('Pause extension pace');f.time(115000);
 assert.match(await f.voice('Check extension pace'),/remaining 35 seconds.*margin 50 seconds/i);
 await f.voice('Resume extension pace');f.time(120000);f.state.indicators.push('RSI 7');await f.voice('Check extension result');
 assert.match(await f.voice('Check extension pace'),/remaining 10 seconds from 1 timed.*margin 70 seconds/i);f.live.dispose();
});
test('Include new repairs and discard incompatible measurement when visit workload changes',async()=>{
 const f=await paceExtension31();await f.voice(estimate31);await f.voice('Learn extension pace');f.state.indicators.shift();
 await f.voice('Repair verified extension');assert.match(await f.voice('Check extension pace'),/remaining 45 seconds/i);
 f.time(105000);f.state.indicators.push('EMA 20','RSI 7');await f.voice('Check extension result');
 assert.match(await f.voice('Check extension pace'),/remaining 20 seconds from 0 timed/i);f.live.dispose();
});
test('Clear timing while retaining pending chart work',async()=>{
 const f=await paceExtension31();await f.voice(estimate31);await f.voice('Learn extension pace');await f.voice('Forget extension pace');
 assert.match(await f.voice('Check extension pace'),/estimate the chart/i);assert.match(await f.voice('Resume verified extension'),/remaining samples, 1 then 3/i);f.live.dispose();
});
test('Stress test overhead without changing stored pace or chart order',async()=>{
 const f=await paceExtension31();await f.voice(estimate31);
 assert.match(await f.voice('Test extension delay 35 seconds per chart'),/remaining 110 seconds.*sample 3 risks expiry/i);
 assert.match(await f.voice('Check extension pace'),/remaining 40 seconds.*margin 65/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Warn on resume and after a slow verification without requiring a timing query',async()=>{
 const f=await paceExtension31();await f.voice(estimate31);f.time(165000);
 assert.match(await f.voice('Resume verified extension'),/sample 3 risks expiry/i);
 f.time(181000);f.state.indicators.push('RSI 7');assert.match(await f.voice('Check extension result'),/sample 3 risks expiry/i);f.live.dispose();
});
test('Do not treat an overdue unfinished chart as zero remaining work',async()=>{
 const f=await paceExtension31();await f.voice(estimate31);await f.voice('Learn extension pace');f.time(119000);
 assert.match(await f.voice('Check extension pace'),/remaining time unknown/i);f.live.dispose();
});
test('Remove a distorted timing without removing verified results or estimates',async()=>{
 const f=await paceExtension31();await f.voice(estimate31);await f.voice('Learn extension pace');f.time(130000);f.state.indicators.push('RSI 7');
 await f.voice('Check extension result');assert.match(await f.voice('Check extension pace'),/remaining 35 seconds/i);
 assert.match(await f.voice('Undo last extension pace'),/remaining 20 seconds from 0 timed/i);
 assert.match(await f.voice('Resume verified extension'),/remaining samples, 3/i);f.live.dispose();
});
test('Respect a one-sided tolerance even if the forbidden side is cheaper or closer',async()=>{
 const f=await verified31();
 const up=await f.voice('Compare extension RSI 440 minutes within 60 minutes without shortening');
 assert.match(up,/480 minutes/);assert.doesNotMatch(up,/420 minutes/);
 const down=await f.voice('Compare extension EMA 1100 minutes within 120 minutes without lengthening');
 assert.match(down,/1080 minutes/);assert.doesNotMatch(down,/1200 minutes/);f.live.dispose();
});
test('Explain per-chart impact and space remaining beyond the protected reserve',async()=>{
 const f=await verified31();await f.voice('Compare extension EMA 1100 minutes within 120 minutes');
 assert.match(await f.voice('Inspect extension option 2'),/100 minutes longer.*sample 3, keep ema 20, 8 spare.*sample 2, keep ema 40, 6 spare/i);
 assert.match(await f.voice('Inspect extension option 1'),/20 minutes shorter.*add ema 18, 7 spare.*add ema 36, 5 spare/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Re-rank under a tighter budget and keep tied results explicit',async()=>{
 const f=await verified31();await f.voice('Compare extension EMA 1100 minutes within 120 minutes');
 assert.match(await f.voice('Recommend extension with 1 addition'),/closest option 2/i);
 await f.voice('Compare extension RSI 450 minutes within 30 minutes');
 assert.match(await f.voice('Recommend extension with 2 additions'),/equally close options 1 and 2/i);
 assert.match(await f.voice('Preview verified extension'),/plan a verified/i);f.live.dispose();
});
test('Recover from an out-of-range number without losing a valid comparison',async()=>{
 const f=await verified31();await f.voice('Compare extension RSI 450 minutes within 30 minutes');
 assert.match(await f.voice('Choose extension option 9'),/comparison retained/i);
 assert.match(await f.voice('Choose extension option 2'),/rsi 16.*rsi 8/i);f.live.dispose();
});
async function reuse31(f,n){
 await f.voice('Compare extension EMA '+n+' minutes within 150 minutes');await f.voice('Choose extension option 2');
}
test('Learn from distinct resolved tradeoffs and avoid counting repeated requests',async()=>{
 const f=await verified31();await reuse31(f,1100);await reuse31(f,1100);
 assert.match(await f.voice('Explain extension preferences'),/ema, accuracy 0, fewer additions 1/i);
 await reuse31(f,1120);assert.match(await f.voice('Compare extension EMA 1090 minutes within 150 minutes'),/favor fewer additions.*options, 2/i);
 assert.match(await f.voice('Preview verified extension'),/plan a verified/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Count a preference for accuracy only after all requested markets are verified',async()=>{
 const f=await verified31();await f.voice('Compare extension EMA 1100 minutes within 150 minutes');await f.voice('Choose extension option 1');
 f.state.indicators.push('EMA 36');await f.voice('Check extension result');
 assert.match(await f.voice('Explain extension preferences'),/no completed/i);
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20','EMA 18']});await f.voice('Check extension result');
 assert.match(await f.voice('Explain extension preferences'),/ema, accuracy 1, fewer additions 0/i);f.live.dispose();
});
test('Forget learned and pending votes without disrupting the active extension',async()=>{
 const f=await verified31();await reuse31(f,1100);await f.voice('Compare extension EMA 1120 minutes within 150 minutes');await f.voice('Choose extension option 1');
 await f.voice('Forget extension preferences');assert.match(await f.voice('Resume verified extension'),/ema 1140/i);
 f.state.indicators.push('EMA 38');await f.voice('Check extension result');Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20','EMA 19']});await f.voice('Check extension result');
 assert.match(await f.voice('Explain extension preferences'),/no completed/i);f.live.dispose();
});
test('Explain a copied period using the actual destination interval and matching source',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.push('RSI 7');
 assert.match(await f.voice('Check extension result'),/rsi 14.*rsi 7 covers 210 minutes here, 210 minutes shorter.*fits sample 3/i);
 f.state.indicators.push('RSI 9');assert.doesNotMatch(await f.voice('Check extension result'),/fits sample/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recognize duplicate copies without blaming pre-existing unrelated indicators',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.push('RSI 14','RSI 14');
 assert.match(await f.voice('Check extension result'),/2 copies of rsi 14/i);f.state.indicators.pop();
 assert.match(await f.voice('Check extension result'),/next sample 3/i);f.live.dispose();
});
test('Learn period mistakes once per chart, coach only relevant studies and honor dismissal',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.push('RSI 7');
 await f.voice('Check extension result');await f.voice('Check extension result');
 assert.match(await f.voice('Inspect review patterns'),/rsi period mismatch on 1/i);
 f.state.indicators.pop();f.state.indicators.push('RSI 14');await f.voice('Check extension result');
 Object.assign(f.state,{market:'silver',frame:'1h',indicators:['EMA 20','RSI 14']});await f.voice('Check extension result');
 f.state.indicators[1]='RSI 7';await f.voice('Check extension result');
 assert.doesNotMatch(await f.voice('Plan verified extension ATR 480 minutes'),/repeated changes/i);await f.voice('Cancel verified extension');
 assert.match(await f.voice('Plan verified extension RSI 480 minutes'),/check rsi 8 bars for 480 minutes/i);
 await f.voice('Dismiss last review issue');assert.doesNotMatch(await f.voice('Resume verified extension'),/repeated changes/i);f.live.dispose();
});
test('Compare ambiguous deviations in order of distance without assigning blame or advancing',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.push('RSI 8','RSI 15','RSI 13');
 assert.match(await f.voice('Check extension result'),/rsi 15 is 30 minutes longer.*rsi 13 is 30 minutes shorter.*rsi 8 is 180 minutes shorter/i);
 assert.match(await f.voice('Inspect review patterns'),/no review issues/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Keep explicitly reviewed unrelated settings and update capacity without extra chart actions',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.push('RSI 14','WMA 7');
 assert.match(await f.voice('Check extension result'),/other settings added, wma 7/i);
 f.state.indicators.push('ATR 9');assert.match(await f.voice('Keep extension extras'),/no extras accepted/i);
 await f.voice('Check extension result');assert.match(await f.voice('Keep extension extras'),/next sample 3/i);
 assert.match(await f.voice('Check verified capacity'),/sample 2 has 5/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Do not allow an extra to conceal a missing duplicate or bypass reserved space',async()=>{
 const f=await verified31();await f.voice(extend31);f.state.indicators.pop();f.state.indicators.push('RSI 14','WMA 7');
 await f.voice('Check extension result');assert.match(await f.voice('Keep extension extras'),/no extras accepted/i);
 f.state.indicators.push('ATR 5','ATR 6','ATR 7','ATR 8','ATR 9','ATR 10');
 await f.voice('Check extension result');assert.match(await f.voice('Keep extension extras'),/no extras accepted/i);f.live.dispose();
});
test('Discover cross-market gaps by duration and block fractional bars without duplicating repeated settings',async()=>{
 const f=await verified31();const report=await f.voice('Find verified gaps');
 assert.match(report,/atr 150 minutes, missing on 3, blocked by interval on 3/i);assert.doesNotMatch(report,/gap 2|ema/i);
 assert.match(await f.voice('Choose verified gap 1'),/no partial/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Convert a discovered gap to a targeted extension and invalidate the old list after verification',async()=>{
 const f=await checked31();assert.match(await f.voice('Find verified gaps'),/atr 300 minutes, missing on 1.*rsi 840 minutes, missing on 3/i);
 await f.voice('Choose verified gap 1');await f.voice('Preview verified extension');assert.deepEqual(f.calls,[]);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[5]);
 f.state.indicators.push('ATR 5');await f.voice('Check extension result');
 assert.match(await f.voice('Choose verified gap 2'),/refresh the gap list/i);f.live.dispose();
});
test('Keep numbered gap choices bound to the displayed page, even after trying to go beyond the end',async()=>{
 const f=await checked31();f.state.indicators.push('WMA 5','WMA 7','WMA 9','WMA 11');await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 assert.match(await f.voice('Find verified gaps'),/page 1 of 2/i);assert.match(await f.voice('Next verified gaps'),/page 2.*wma 540/i);
 assert.match(await f.voice('Next verified gaps'),/page retained/i);assert.match(await f.voice('Choose verified gap 1'),/sample 3, add wma 9/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Maximize jointly feasible gaps without spending the same slot twice',async()=>{
 const f=await checked31();f.state.indicators.push(...Array(7).fill('WMA 10'));await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5','ATR 7','ATR 9']});
 await f.voice('Recheck verified charts');await f.voice('Accept checked changes');await f.voice('Find verified gaps');
 assert.match(await f.voice('Optimize verified gaps with 5 additions'),/close 3 of 5 gaps with 3 additions/i);
 assert.match(await f.voice('Inspect gap plan'),/sample 1 has 0/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Prioritize a requested indicator across pages while respecting a shared budget',async()=>{
 const f=await checked31();f.state.indicators.push('HMA 5','HMA 7','HMA 9','HMA 11');await f.voice('Recheck verified charts');await f.voice('Accept checked changes');await f.voice('Find verified gaps');
 assert.match(await f.voice('Optimize verified gaps with 1 addition prioritizing RSI'),/prioritized rsi, 1 gaps.*rsi 840/i);
 await f.voice('Start gap plan');assert.deepEqual(f.calls,[]);await f.voice('Open verified extension');assert.equal(f.calls.at(-1).market,'xag');f.live.dispose();
});
test('Start only the first planned gap and require re-evaluation after chart changes',async()=>{
 const f=await checked31();await f.voice('Find verified gaps');await f.voice('Optimize verified gaps with 2 additions');
 assert.match(await f.voice('Inspect gap plan'),/atr 300, rsi 840/i);await f.voice('Start gap plan');await f.voice('Preview verified extension');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[5]);f.state.indicators.push('ATR 5');await f.voice('Check extension result');
 assert.match(await f.voice('Start gap plan'),/refresh the gap list/i);f.live.dispose();
});
async function startGaps31(){
 const f=await checked31();await f.voice('Find verified gaps');await f.voice('Optimize verified gaps with 2 additions');await f.voice('Start gap plan');return f;
}
test('Continue the saved gap sequence across approvals without replaying the completed study',async()=>{
 const f=await startGaps31();f.state.indicators.push('ATR 5');await f.voice('Check extension result');
 assert.match(await f.voice('Check gap plan'),/1 of 2 covered.*next, rsi 840/i);
 assert.match(await f.voice('Continue gap plan'),/sample 3, add rsi 14/i);assert.deepEqual(f.calls,[]);
 await f.voice('Open verified extension');Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview verified extension');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14]);
 f.state.indicators.push('RSI 14');await f.voice('Check extension result');assert.match(await f.voice('Check gap plan'),/all 2 planned gaps/i);f.live.dispose();
});
test('Recompute all remaining gaps after a manual correction instead of applying a duplicate',async()=>{
 const f=await startGaps31();f.state.indicators.push('ATR 5');await f.voice('Check extension result');
 Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5','RSI 14']});await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 assert.match(await f.voice('Continue gap plan'),/all 2 planned gaps/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Protect later planned gaps from repair overspend and retain verification after discarding the sequence',async()=>{
 const f=await startGaps31();f.state.indicators.shift();
 assert.match(await f.voice('Repair verified extension'),/needs 1 more addition/i);
 f.state.indicators.push('EMA 20','ATR 5');await f.voice('Check extension result');
 assert.match(await f.voice('Discard gap plan'),/verified changes retained/i);assert.match(await f.voice('Compare verified charts'),/atr 300 minutes/i);f.live.dispose();
});
async function group31(){
 const f=await checked31();f.state.indicators.push('WMA 9','WMA 11');await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 await f.voice('Find verified gaps');await f.voice('Optimize verified gaps with 4 additions');await f.voice('Start gap plan');
 f.state.indicators.push('ATR 5');await f.voice('Check extension result');return f;
}
test('Calculate grouped approval savings and route to the pending chart',async()=>{
 const f=await group31();assert.match(await f.voice('Group gap plan'),/sample 3 needs 3.*1 approval instead of 3/i);
 assert.deepEqual(f.calls,[]);await f.voice('Open grouped gap plan');assert.equal(f.calls.at(-1).market,'xag');f.live.dispose();
});
test('Approve several exact settings together then verify and account for every gap',async()=>{
 const f=await group31();Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview grouped gap plan');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,9,11]);
 f.state.indicators.push('RSI 14','WMA 9','WMA 11');assert.match(await f.voice('Verify grouped gap plan'),/verified 3 grouped/i);
 assert.match(await f.voice('Check gap plan'),/all 4 planned gaps/i);f.live.dispose();
});
test('Reject partial grouped results and revoke pending approval after drift',async()=>{
 const f=await group31();Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview grouped gap plan');f.state.indicators.push('RSI 14');assert.match(await f.voice('Verify grouped gap plan'),/differs/i);
 f.state.indicators.pop();await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function partialGroup31(){
 const f=await group31();Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview grouped gap plan');await f.voice('Apply chart setup');f.calls.length=0;f.state.indicators.push('WMA 9');return f;
}
test('Identify grouped successes, failures, baseline losses and duplicate extras independently',async()=>{
 const f=await partialGroup31();f.state.indicators.shift();f.state.indicators.push('WMA 9');
 assert.match(await f.voice('Audit grouped gap plan'),/visible, wma 9.*pending, rsi 14, wma 11.*lost, ema 20.*unexpected, wma 9/i);
 assert.match(await f.voice('Save partial gap plan'),/no partial/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Retry just failed settings then verify against the original full plan',async()=>{
 const f=await partialGroup31();await f.voice('Retry grouped gap plan');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,11]);f.state.indicators.push('RSI 14','WMA 11');
 assert.match(await f.voice('Verify grouped gap plan'),/verified 3 grouped/i);assert.match(await f.voice('Check gap plan'),/all 4 planned/i);f.live.dispose();
});
test('Save confirmed settings and replan only remaining gaps at the original budget',async()=>{
 const f=await partialGroup31();assert.match(await f.voice('Save partial gap plan'),/saved 1 verified.*pending, rsi 14, wma 11/i);
 assert.match(await f.voice('Check gap plan'),/2 of 4 covered.*remaining additions, 2/i);
 await f.voice('Preview grouped gap plan');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,11]);f.live.dispose();
});
test('A late successful addition revokes approval of the pending retry',async()=>{
 const f=await partialGroup31();await f.voice('Retry grouped gap plan');f.state.indicators.push('RSI 14');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reduce the remaining sequence without disturbing completed work or silently adopting it',async()=>{
 const f=await group31();assert.match(await f.voice('Reduce gap plan to 1 addition'),/proposed remaining, rsi 840.*set aside, wma 540, wma 660/i);
 assert.match(await f.voice('Check gap plan'),/1 of 4 covered/i);await f.voice('Accept reduced gap plan');
 assert.match(await f.voice('Check gap plan'),/1 of 2 covered.*remaining additions, 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('A fresh verified observation invalidates a proposed reduction',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');f.state.indicators.push('HMA 17');
 await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 assert.match(await f.voice('Accept reduced gap plan'),/fresh reduction/i);assert.match(await f.voice('Check gap plan'),/1 of 4 covered/i);f.live.dispose();
});
test('Undo a reduction after further verified work without replaying it',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 1 addition');await f.voice('Accept reduced gap plan');
 Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});await f.voice('Preview grouped gap plan');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14]);
 f.state.indicators.push('RSI 14');await f.voice('Verify grouped gap plan');await f.voice('Undo reduced gap plan');
 assert.match(await f.voice('Check gap plan'),/2 of 4 covered.*remaining additions, 2/i);f.live.dispose();
});
const fit31='Fit gap plan at 10 seconds per approval plus 5 seconds per addition and 10 seconds per switch';
test('Estimate grouped work with a single approval and actual navigation overhead',async()=>{
 const f=await group31();assert.match(await f.voice(fit31),/all remaining gaps fit.*estimate 35 seconds.*margin 70/i);
 Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});assert.match(await f.voice(fit31),/estimate 25 seconds.*margin 80/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Choose the best feasible subset at a strict deadline and keep it provisional',async()=>{
 const f=await group31();f.time(165000);assert.match(await f.voice(fit31),/needs 2 additions.*estimate 30 seconds.*margin 5/i);
 assert.match(await f.voice('Check gap plan'),/1 of 4 covered/i);await f.voice('Accept reduced gap plan');
 assert.match(await f.voice('Check gap plan'),/1 of 3 covered/i);f.live.dispose();
});
test('Reject an obsolete schedule when the projected finish reaches expiry or focus changes',async()=>{
 const f=await group31();f.time(165000);await f.voice(fit31);f.time(170000);
 assert.match(await f.voice('Accept reduced gap plan'),/recalculate/i);
 await f.voice(fit31);Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 assert.match(await f.voice('Accept reduced gap plan'),/recalculate/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Count equally ranked subsets even when they use identical chart slots',async()=>{
 const f=await group31();assert.match(await f.voice('Reduce gap plan to 2 additions'),/3 equally ranked choices/i);
 assert.match(await f.voice('Compare reduced gap plan'),/always included, none.*flexible, rsi 840, wma 540, wma 660/i);f.live.dispose();
});
test('Pin a deferred duration and expose which remaining decisions are still flexible',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');
 assert.match(await f.voice('Keep WMA 660 minutes in reduction'),/2 equally ranked choices/i);
 assert.match(await f.voice('Compare reduced gap plan'),/always included, wma 660.*flexible, rsi 840, wma 540/i);
 await f.voice('Accept reduced gap plan');Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview grouped gap plan');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,11]);f.live.dispose();
});
test('Do not silently relax a timed proposal when the user requests a different choice',async()=>{
 const f=await group31();f.time(165000);await f.voice(fit31);assert.match(await f.voice('Keep WMA 660 minutes in reduction'),/timed proposal retained/i);
 assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Preserve several required settings and execute the exact agreed combination',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');await f.voice('Keep WMA 540 minutes in reduction');
 assert.match(await f.voice('Also keep WMA 660 minutes in reduction'),/remaining, wma 540, wma 660.*aside, rsi 840/i);
 await f.voice('Accept reduced gap plan');Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview grouped gap plan');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[9,11]);f.live.dispose();
});
test('Exclude an unwanted duration and detect contradictory requirements',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');
 assert.match(await f.voice('Exclude RSI 840 minutes in reduction'),/remaining, wma 540, wma 660/i);
 assert.match(await f.voice('Also keep RSI 840 minutes in reduction'),/conflicting requirement/i);
 assert.match(await f.voice('Compare reduced gap plan'),/always included, wma 540, wma 660/i);f.live.dispose();
});
test('Quantify combined budget conflicts and undo only the last successful constraint',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');await f.voice('Keep WMA 660 minutes in reduction');await f.voice('Also keep RSI 840 minutes in reduction');
 assert.match(await f.voice('Also keep WMA 540 minutes in reduction'),/need 3 additions, short by 1/i);
 assert.match(await f.voice('Undo constraint on gap plan'),/always included, wma 660.*flexible, rsi 840, wma 540/i);
 assert.match(await f.voice('Undo constraint on gap plan'),/always included, none/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Distinguish explicit requirements from incidental choices under a fixed allowance',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');await f.voice('Keep WMA 660 minutes in reduction');await f.voice('Exclude RSI 840 minutes in reduction');
 assert.match(await f.voice('Read constraints on gap plan'),/required, wma 660.*excluded, rsi 840.*limit 2/i);f.live.dispose();
});
test('Release a single older constraint without undoing later decisions',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');await f.voice('Keep WMA 660 minutes in reduction');await f.voice('Exclude RSI 840 minutes in reduction');
 await f.voice('Release WMA 660 minutes in reduction');assert.match(await f.voice('Read constraints on gap plan'),/required, none.*excluded, rsi 840/i);
 await f.voice('Undo constraint on gap plan');assert.match(await f.voice('Read constraints on gap plan'),/required, wma 660.*excluded, rsi 840/i);f.live.dispose();
});
const refit31=fit31.replace('Fit gap','Fit reduced gap');
test('Recalculate a constrained reduction under a deadline without losing the required duration',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');await f.voice('Keep WMA 660 minutes in reduction');f.time(170000);
 assert.match(await f.voice(refit31),/remaining, wma 660.*estimate 25 seconds/i);await f.voice('Accept reduced gap plan');
 assert.match(await f.voice('Check gap plan'),/next, wma 660/i);f.live.dispose();
});
test('Explain the minimum time for required work without dropping requirements at expiry',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');await f.voice('Keep WMA 660 minutes in reduction');f.time(176000);
 assert.match(await f.voice(refit31),/alone need 25 seconds.*more than 1 second/i);assert.match(await f.voice('Read constraints on gap plan'),/required, wma 660/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Preserve accepted requirements when tightening an already reduced plan',async()=>{
 const f=await group31();await f.voice('Reduce gap plan to 2 additions');await f.voice('Keep WMA 660 minutes in reduction');await f.voice('Accept reduced gap plan');
 assert.match(await f.voice('Read constraints on gap plan'),/accepted requirements, wma 660/i);
 assert.match(await f.voice('Reduce gap plan to 1 addition'),/remaining, wma 660/i);f.live.dispose();
});
test('Step back through successive accepted reductions and restore each allowance',async()=>{
 const f=await group31();for(const n of [2,1]){await f.voice('Reduce gap plan to '+n+' additions');await f.voice('Accept reduced gap plan')}
 assert.match(await f.voice('Check gap plan'),/1 of 2 covered/i);await f.voice('Undo reduced gap plan');
 assert.match(await f.voice('Check gap plan'),/1 of 3 covered/i);await f.voice('Undo reduced gap plan');
 assert.match(await f.voice('Check gap plan'),/1 of 4 covered/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Warn about a lost time margin after adoption and recalculate when already on the target',async()=>{
 const f=await group31();f.time(165000);await f.voice(fit31);await f.voice('Accept reduced gap plan');
 assert.match(await f.voice('Check gap plan'),/grouped margin 5 seconds/i);f.time(171000);
 assert.match(await f.voice('Group gap plan'),/risks expiry/i);Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 assert.match(await f.voice('Check gap plan'),/grouped margin 9 seconds/i);f.live.dispose();
});
test('Resume a pending group using what is actually visible without treating it as verified',async()=>{
 const f=await partialGroup31();assert.match(await f.voice('Resume grouped gap plan'),/pending sample 3.*audit partial/i);
 f.state.indicators.push('RSI 14','WMA 11');assert.match(await f.voice('Resume grouped gap plan'),/all planned settings visible/i);
 assert.match(await f.voice('Verify grouped gap plan'),/verified 3 grouped/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Navigate back to a partially updated group even after drift has been observed',async()=>{
 const f=await partialGroup31();await f.voice('Audit grouped gap plan');Object.assign(f.state,{market:'oil',indicators:[]});
 assert.match(await f.voice('Resume grouped gap plan'),/return to silver/i);await f.voice('Return to grouped gap plan');
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].market,'xag');assert.equal(f.calls[0].frame,'1h');f.live.dispose();
});
test('Dismiss a pending group without discarding the saved sequence or applying the old approval',async()=>{
 const f=await group31();Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview grouped gap plan');assert.match(await f.voice('Dismiss grouped gap plan'),/approval cleared/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);assert.match(await f.voice('Check gap plan'),/1 of 4 covered/i);f.live.dispose();
});
test('A different pending chart cannot silently replace the grouped recovery target',async()=>{
 const f=await startGaps31();await f.voice('Cancel verified extension');await f.voice('Preview grouped gap plan');
 Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 assert.match(await f.voice('Preview grouped gap plan'),/resolve the pending group on sample 1/i);
 assert.match(await f.voice('Resume grouped gap plan'),/return to gold/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
async function lostGroup31(cap=5){
 const f=await checked31();f.state.indicators.push('WMA 9','WMA 11');await f.voice('Recheck verified charts');await f.voice('Accept checked changes');
 await f.voice('Find verified gaps');await f.voice('Optimize verified gaps with '+cap+' additions');await f.voice('Start gap plan');
 f.state.indicators.push('ATR 5');await f.voice('Check extension result');
 Object.assign(f.state,{market:'silver',indicators:['EMA 20','SMA 10','ATR 5']});
 await f.voice('Preview grouped gap plan');await f.voice('Apply chart setup');f.calls.length=0;f.state.indicators=['SMA 10','ATR 5','WMA 9'];return f;
}
test('Reconstruct a lost original setting alongside only the unfinished grouped additions',async()=>{
 const f=await lostGroup31();await f.voice('Repair grouped gap plan');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,14,11]);f.state.indicators.push('EMA 20','RSI 14','WMA 11');
 assert.match(await f.voice('Verify grouped gap plan'),/verified 3 grouped/i);f.live.dispose();
});
test('Restore the original chart separately and retry only missing grouped work',async()=>{
 const f=await lostGroup31();await f.voice('Restore grouped gap plan');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20]);f.state.indicators.push('EMA 20');
 await f.voice('Retry grouped gap plan');await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[20,14,11]);f.live.dispose();
});
test('Reserve planned additions before permitting a repair and reject stale approvals',async()=>{
 const f=await lostGroup31(4);assert.match(await f.voice('Repair grouped gap plan'),/short by 1/i);assert.deepEqual(f.calls,[]);f.live.dispose();
 const g=await lostGroup31();await g.voice('Repair grouped gap plan');g.state.indicators.push('EMA 20');await g.voice('Apply chart setup');assert.deepEqual(g.calls,[]);g.live.dispose();
});
test('Review and retain independent manual changes through a partial retry and final verification',async()=>{
 const f=await partialGroup31();f.state.indicators.push('HMA 13');
 assert.match(await f.voice('Audit grouped gap plan'),/room after all planned additions and reserve, 4 slots/i);
 assert.match(await f.voice('Keep extras for gap plan'),/preserving hma 13/i);
 await f.voice('Retry grouped gap plan');await f.voice('Apply chart setup');assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[14,11]);
 f.state.indicators.push('RSI 14','WMA 11');assert.match(await f.voice('Verify grouped gap plan'),/verified 3 grouped/i);
 assert.match(await f.voice('Check verified capacity'),/sample 3 has 4/i);f.live.dispose();
});
test('Identify plausible substitutes and duplicated extras instead of keeping them as unrelated',async()=>{
 const f=await partialGroup31();f.state.indicators.push('WMA 13');assert.match(await f.voice('Audit grouped gap plan'),/possible substitutes, wma 13/i);
 f.state.indicators.push('WMA 13');assert.match(await f.voice('Keep extras for gap plan'),/duplicate copies/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Recheck extra settings and protect space needed by pending steps',async()=>{
 const f=await partialGroup31();f.state.indicators.push('HMA 5');await f.voice('Audit grouped gap plan');f.state.indicators.push('HMA 6');
 assert.match(await f.voice('Keep extras for gap plan'),/changed/i);
 f.state.indicators.push('HMA 7','HMA 8','HMA 9','HMA 10');
 assert.match(await f.voice('Audit grouped gap plan'),/short by 1 slot/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Reverse kept extras without changing the chart and revoke the last retry',async()=>{
 const f=await partialGroup31();f.state.indicators.push('HMA 13');await f.voice('Audit grouped gap plan');await f.voice('Keep extras for gap plan');
 await f.voice('Retry grouped gap plan');assert.match(await f.voice('Undo extras for gap plan'),/live settings unchanged/i);
 await f.voice('Apply chart setup');assert.deepEqual(f.calls,[]);assert.match(await f.voice('Audit grouped gap plan'),/unexpected, hma 13/i);f.live.dispose();
});
test('Reject a previously reviewed layout after intervening observed changes even if restored',async()=>{
 const f=await partialGroup31();f.state.indicators.push('HMA 13');await f.voice('Audit grouped gap plan');
 f.state.indicators.push('HMA 7');await f.voice('Resume grouped gap plan');f.state.indicators.pop();
 assert.match(await f.voice('Keep extras for gap plan'),/audit the current chart/i);f.live.dispose();
});
test('Explain the source observation and age for every pending period',async()=>{
 const f=await partialGroup31();f.time(99000);
 assert.match(await f.voice('Explain grouped gap plan'),/rsi 14 matches 840 minutes on sample 1 checked 4 seconds ago.*wma 11 matches 660 minutes/i);assert.deepEqual(f.calls,[]);f.live.dispose();
});
test('Expose equally close alternatives without guessing which period was intended',async()=>{
 const f=await partialGroup31();f.state.indicators.pop();f.state.indicators.push('WMA 10');
 assert.match(await f.voice('Audit grouped gap plan'),/nearest to 9 or 11, off by 60 minutes/i);f.live.dispose();
});
test('Isolate a requested missing study and preserve the remaining verification target',async()=>{
 const f=await partialGroup31();assert.match(await f.voice('Isolate WMA 9 in gap plan'),/not pending/i);
 await f.voice('Isolate WMA 11 in gap plan');assert.deepEqual(f.calls,[]);await f.voice('Apply chart setup');
 assert.deepEqual(f.calls.filter(x=>x.do==='ind').map(x=>x.list[0].n),[11]);f.state.indicators.push('WMA 11');
 assert.match(await f.voice('Audit grouped gap plan'),/pending, rsi 14\./i);f.live.dispose();
});
