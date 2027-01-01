import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function talk24(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
  MutationObserver:class{observe(){}},addEventListener(){},removeEventListener(){},clearInterval(){},
  setTimeout(fn,ms){scheduled.set(ms,fn);return ms},clearTimeout(ms){scheduled.delete(ms)},btoa,AbortSignal,AbortController,
  fetch:(_,o)=>new Promise(resolve=>requests.push({audio:JSON.parse(o.body).audio,signal:o.signal,finish:(text,status=200,delay)=>resolve({ok:status===200,status,headers:{get:()=>delay},json:async()=>({text})})})),
  AudioContext:class{state='running';audioWorklet={addModule:async()=>{}};async resume(){}async close(){}createGain(){return {gain:{},connect(){}}}createMediaStreamSource(){return {connect(){}}}},
  AudioWorkletNode:class{constructor(){this.port=port={}}connect(n){return n}disconnect(){}}
 };
 options.setup?.(w,track);w.window=w;runInNewContext(readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8'),w);
 const form=el(),v=options.player||{quiet(){},aloud(t,done){spoken.push(t);done(true);return true}};
 const live=w.AureumCompanionLive.mount({root:el(),panel:el(),chat:el(),hello:el(),form,face:()=>'',voice:()=>v,alive:options.alive||(()=>true),busy:options.busy||(()=>false),stop:options.stop,status(){},ask:async q=>{asked.push(q);if(fail)throw Error('private details');live.reply('Done.')}});
 const flush=()=>new Promise(r=>setImmediate(r));
 const start=async()=>{form.children[0].onclick();await flush();scheduled.get(260)();spoken.length=0;};
 const speak=()=>{for(let i=0;i<60;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(320)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(320).fill(x)}})};
}
test('Ending Talk cancels every unfinished transcription',async()=>{
 const f=await talk24();f.speak();f.speak();assert.equal(f.requests.length,2);f.live.end();
 assert.ok(f.requests.every(r=>r.signal.aborted));f.live.dispose();
});
test('Ignored cancellation cannot carry old words into the next call',async()=>{
 const f=await talk24();f.speak();f.live.end();await f.start();f.requests[0].finish('old private request');await f.flush();
 f.speak();f.requests[1].finish('show gold');await f.flush();assert.deepEqual(f.asked,['show gold']);f.live.dispose();
});
test('Losing either part of a multi-part request blocks partial chart commands',async()=>{
 for(const bad of [0,1]){
  const f=await talk24();f.speak();f.speak();
  f.requests[1-bad].finish('remove all drawings');f.requests[bad].finish('',503);await f.flush();
  assert.deepEqual(f.asked,[]);assert.match(f.spoken.at(-1),/whole request/);f.live.dispose();
 }
});
test('Empty transcription prompts aloud and a clean next turn works',async()=>{
 const f=await talk24();f.speak();f.requests[0].finish('');await f.flush();assert.match(f.spoken.join(' '),/say it again/);
 f.speak();f.requests[1].finish('show silver');await f.flush();assert.deepEqual(f.asked,['show silver']);f.live.dispose();
});
test('Voice request failure gives a safe spoken warning without replaying an action',async()=>{
 const f=await talk24(true);f.speak();f.requests[0].finish('clear chart');await f.flush();
 assert.match(f.spoken.join(' '),/Check the page/);assert.doesNotMatch(f.spoken.join(' '),/private details/);assert.equal(f.asked.length,1);f.live.dispose();
});
test('Authorization failure in an earlier fragment ends the call before applying later words',async()=>{
 const f=await talk24();f.speak();f.speak();f.requests[0].finish('',403);await f.flush();
 assert.equal(f.live.on(),false);assert.ok(f.requests[1].signal.aborted);assert.deepEqual(f.asked,[]);f.live.dispose();
});
const long24='Gold is open. Silver is visible. Both use hourly candles. No studies are queued. The preview is unchanged. Check the dates.';
test('Short Talk replies advance one sentence per request and restore normal length',async()=>{
 const f=await talk24();await f.voice('Keep spoken replies short');f.spoken.length=0;f.live.reply(long24);
 assert.deepEqual(f.spoken,['Gold is open.']);assert.equal(await f.voice('Go on'),'Silver is visible.');
 await f.voice('Normal spoken replies');assert.match(await f.voice('Go on'),/Both use hourly candles.*Check the dates/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Read a numbered sentence without moving the current continuation point',async()=>{
 const f=await talk24();f.live.reply(long24);assert.equal(await f.voice('Read sentence three'),'Both use hourly candles.');
 assert.match(await f.voice('Read sentence 7'),/outside/);assert.match(await f.voice('Go on'),/^The preview/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Restart from the beginning after advancing to the second chunk',async()=>{
 const f=await talk24();f.live.reply(long24);await f.voice('Go on');assert.match(await f.voice('Restart the answer'),/^Gold is open/);
 assert.match(await f.voice('Go on'),/^The preview/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Jump to the conclusion without replaying the chart request or previous call',async()=>{
 const f=await talk24();f.live.reply(long24);assert.equal(await f.voice('Read the last sentence'),'Check the dates.');
 f.live.end();await f.start();assert.match(await f.voice('Read the last sentence'),/no spoken answer/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Ask how much remains without changing the answer',async()=>{
 const f=await talk24();f.live.reply(long24);assert.equal(await f.voice('How much is left to hear?'),'2 sentences left.');
 await f.voice('Go on');assert.equal(await f.voice('How much is left to hear?'),'No more sentences queued.');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Go on bypasses the unfinished-phrase timer while genuine unfinished speech waits',async()=>{
 const f=await talk24();f.live.reply(long24);
 assert.equal(await f.voice('Go on.'),'The preview is unchanged. Check the dates.');
 assert.equal(await f.voice('Show gold on'),'');assert.deepEqual(f.asked,[]);f.live.dispose();
});
import {createRequire} from 'node:module';
const Live24=createRequire(import.meta.url)('../assets/companion-live.js');
function output24(t,n=2){
 t.mock.timers.enable({apis:['setTimeout']});
 const voices=[],spoken=[],events=new Set(),results=[];
 const add=id=>voices.push({voiceURI:id,lang:'en-GB',localService:true});
 for(let i=0;i<n;i++)add(String(i));
 const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text}},speechSynthesis:{
  getVoices:()=>voices,speak:u=>spoken.push(u),cancel(){},addEventListener:(k,f)=>events.add(f),removeEventListener:(k,f)=>events.delete(f)}};
 const device=Live24.deviceOutput(host,()=>true),say=p=>device.say(p,'Ready',1,ok=>results.push(ok));
 return {device,say,spoken,results,events,add,voices};
}
test('Wait briefly for late installed voices without using remote output',t=>{
 const f=output24(t,0);assert.ok(f.say());f.voices.push({lang:'en-US',localService:false});f.events.forEach(cb=>cb());
 assert.equal(f.spoken.length,0);f.add('offline');f.events.forEach(cb=>cb());
 assert.equal(f.spoken[0].voice.voiceURI,'offline');assert.equal(f.events.size,0);f.spoken[0].onend();assert.deepEqual(f.results,[true]);
});
test('Unavailable local voices release the queue and stop listening for voice changes',t=>{
 const f=output24(t,0);f.say();t.mock.timers.tick(750);assert.deepEqual(f.results,[false]);assert.equal(f.events.size,0);
 f.say();f.device.quiet();assert.equal(f.events.size,0);
});
test('Fallback tries the second installed voice only before speech starts',t=>{
 const f=output24(t);f.say();f.spoken[0].onerror();assert.equal(f.spoken[1].voice.voiceURI,'1');f.spoken[1].onend();
 f.device.reset();f.say();f.spoken[2].onstart();f.spoken[2].onerror();assert.equal(f.spoken.length,3);assert.deepEqual(f.results,[true,false]);
});
test('Silent local start times out in 1800ms while active speech keeps its full playback budget',t=>{
 const f=output24(t);f.say();t.mock.timers.tick(1800);assert.equal(f.spoken.length,2);f.spoken[1].onstart();t.mock.timers.tick(1900);assert.deepEqual(f.results,[]);f.spoken[1].onend();assert.deepEqual(f.results,[true]);
});
test('Interrupted primary failure cannot replay a stale sentence during the new turn',t=>{
 const f=output24(t);let late;f.say({aloud(text,end){late=end;return true}});f.device.quiet();f.say();late(false);
 assert.equal(f.spoken.length,1);f.spoken[0].onend();assert.deepEqual(f.results,[true]);
});
test('Working fallback stays preferred until the call closes',t=>{
 const f=output24(t);let tries=0;const primary={aloud(){tries++;return false}};
 f.say(primary);f.spoken[0].onerror();f.spoken[1].onend();f.say(primary);
 assert.equal(tries,1);assert.equal(f.spoken[2].voice.voiceURI,'1');f.device.reset();f.say(primary);assert.equal(tries,2);
});
async function open24(){
 const inputs=[],events=[],tracks=[],setup=w=>{
  const Base=w.AudioContext;
  w.AudioContext=class extends Base{audioWorklet={addModule:async()=>{events.push('module')}}};
  w.navigator.mediaDevices.getUserMedia=()=>new Promise((resolve,reject)=>{
   const track={stopped:false,stop(){this.stopped=true},addEventListener(k,fn){this.ended=fn}};
   tracks.push(track);inputs.push({accept:()=>resolve({getAudioTracks:()=>[track],getTracks:()=>[track]}),reject});events.push('mic');
  });
 };
 const f=await talk24(false,{setup,manual:true});return {...f,inputs,events,tracks};
}
test('Talk prepares audio processing while microphone permission is pending',async()=>{
 const f=await open24();f.tap();await f.flush();assert.deepEqual(f.events.sort(),['mic','module']);f.inputs[0].accept();await f.flush();assert.ok(f.spoken.length);f.live.dispose();
});
test('A permission grant arriving after hangup releases only its own microphone',async()=>{
 const f=await open24();f.tap();f.live.end();f.tap();f.inputs[1].accept();await f.flush();f.inputs[0].accept();await f.flush();
 assert.ok(f.tracks[0].stopped);assert.equal(f.tracks[1].stopped,false);assert.ok(f.live.on());f.live.dispose();
});
test('An older permission denial cannot dismiss the current call',async()=>{
 const f=await open24();f.tap();f.live.end();f.tap();f.inputs[1].accept();await f.flush();f.inputs[0].reject(Error('denied'));await f.flush();
 assert.ok(f.live.on());assert.equal(f.tracks[1].stopped,false);f.live.dispose();
});
test('Disconnect notifications only end the matching microphone session',async()=>{
 const f=await open24();f.tap();f.inputs[0].accept();await f.flush();f.live.end();f.tap();f.inputs[1].accept();await f.flush();
 f.tracks[0].ended();assert.ok(f.live.on());f.tracks[1].ended();assert.equal(f.live.on(),false);f.live.dispose();
});
test('Mute discards outstanding recognition before any chart change',async()=>{
 const f=await talk24();f.speak();f.mute();assert.equal(f.track.enabled,false);assert.ok(f.requests[0].signal.aborted);
 f.requests[0].finish('remove drawings');await f.flush();assert.deepEqual(f.asked,[]);f.mute();await f.voice('show gold');assert.deepEqual(f.asked,['show gold']);f.live.dispose();
});
test('Unmuting starts with clean microphone pre-roll',async()=>{
 const f=await talk24();for(let i=0;i<12;i++)f.feed(.08,777);f.mute();f.mute();f.speak();
 const raw=Buffer.from(f.requests[0].audio,'base64');assert.ok(raw.subarray(44).every(x=>x===0));f.live.dispose();
});
test('Do not start Talk on a microphone already disconnected during setup',async()=>{
 const f=await open24();f.tap();f.tracks[0].readyState='ended';f.inputs[0].accept();await f.flush();assert.equal(f.live.on(),false);assert.ok(f.tracks[0].stopped);f.live.dispose();
});
async function local24(){
 const audio=[],setup=w=>{
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  w.speechSynthesis={getVoices:()=>['remote','alpha','beta'].map(id=>({voiceURI:id,localService:id!=='remote',lang:'en-US'})),cancel(){},speak(u){audio.push([u.text,u.voice.voiceURI]);u.onend()}};
 };
 return {...await talk24(false,{setup}),audio};
}
test('Fast local mode routes answers around the configured player until hangup',async()=>{
 const f=await local24();await f.voice('Use fast local voice');assert.equal(await f.voice('Show gold'),'');
 assert.deepEqual(f.audio.at(-1),['Done.','alpha']);f.live.end();await f.start();assert.equal(await f.voice('Show silver'),'Done.');f.live.dispose();
});
test('Try another installed voice without selecting remote entries',async()=>{
 const f=await local24();await f.voice('Use fast local voice');await f.voice('Try another local voice');await f.voice('Show gold');assert.equal(f.audio.at(-1)[1],'beta');
 await f.voice('Try another local voice');assert.equal(f.audio.at(-1)[1],'alpha');f.live.dispose();
});
test('Local audio check does not run a command or replace a spoken answer',async()=>{
 const f=await local24();f.live.reply('Chart loaded.');await f.voice('Test local audio');
 assert.match(f.audio[0][0],/One, two, three/);assert.equal(await f.voice('Repeat'),'Chart loaded.');assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Recover a spoken result directly on the device without repeating its page action',async()=>{
 const f=await local24();await f.voice('Show gold');await f.voice('Repeat using local voice');
 assert.deepEqual(f.audio,[['Done.','alpha']]);assert.deepEqual(f.asked,['Show gold']);f.live.dispose();
});
test('Voice status distinguishes configured and local playback without disclosing voice names',async()=>{
 const f=await local24();await f.voice('Check voice status');assert.equal(f.audio.at(-1)[0],'Device playback. 2 local English voices listed.');
 await f.voice('Use fast local voice');await f.voice('Check voice status');assert.match(f.audio.at(-1)[0],/^Fast local playback/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Overlong studio sentences go straight to the device without a rejected request',async()=>{
 const f=await talk24();f.live.offer({hear:true,say:true});const text='Gold '.repeat(85).trim()+'.';
 f.live.reply(text);assert.equal(f.requests.length,0);assert.equal(f.spoken.at(-1),text);f.live.dispose();
});
test('Explicit local playback stays off the studio route when no installed voice exists',async()=>{
 const f=await talk24();f.live.offer({hear:true,say:true});await f.voice('Use fast local voice');f.live.reply('Chart loaded.');
 assert.equal(f.requests.length,1);assert.equal(f.spoken.length,0);f.live.dispose();
});
const Tasks24=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function spoken24(text,expected){
 const calls=[],env={chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'},now:()=>Date.now(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const r=await Tasks24.run(Tasks24.plan(text),env);assert.ok(r.ok,r.text);
 assert.deepEqual(calls.filter(s=>s.do==='ind').flatMap(s=>s.list.map(v=>v.t+v.n)),expected);return calls;
}
test('Transcribed initials and hyphenated spoken periods reach chart controls',()=>spoken24('Add E. M. A. twenty-one.',['ema21']));
test('Spoken multi-period list retains the final whole hundred',()=>spoken24('Add EMA twenty, fifty and two hundred',['ema20','ema50','ema200']));
test('Mixed voice study assignments keep the target market and interval',async()=>{
 const calls=await spoken24('Add RSI fourteen and A T R nine to gold 1h',['rsi14','atr9']);
 assert.equal(calls.at(-1).market,'xau');assert.equal(calls.at(-1).frame,'1h');
});
test('Spoken range and stride produce the intended progression',()=>spoken24('Add EMA from ten to forty every ten',['ema10','ema20','ema30','ema40']));
test('Spoken respective periods pair with just one family each',()=>spoken24('Add EMA and SMA at twenty and fifty respectively',['ema20','sma50']));
test('Spoken shared periods expand across both families',()=>spoken24('Add EMA and SMA at twenty and fifty each',['ema20','ema50','sma20','sma50']));
test('Voice chart opening precedes attached spoken study',async()=>{
 const calls=await spoken24('Show gold on the four hour chart with E M A twenty',['ema20']);
 assert.equal(calls[0].market,'xau');assert.equal(calls[0].frame,'4h');assert.equal(calls[0].do,'chart');
});
test('Reject ambiguous hundred conjunction and unrelated action suffixes',()=>{
 assert.equal(Tasks24.plan('Add EMA one hundred and fifty')[0].do,'indIssue');
 for(const q of ['Add EMA twenty and buy gold','Add EMA twenty and submit a live order','Add E M A twelve and read my documents'])
 assert.ok(!Tasks24.plan(q)?.some(s=>s.do==='ind'||s.do==='chart'));
});
const grid24='Preview comparison studies for gold fifteen minutes versus gold one hour versus silver four hours using ';
async function compare24(rule,expected){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>Tasks24.run(Tasks24.plan(q),env);
 const result=await run(grid24+rule);assert.equal(result.ok,true,result.text);assert.deepEqual(calls,[]);
 const applied=await run('apply chart setup');assert.equal(applied.ok,true,applied.text);
 const studies=calls.filter(s=>s.do==="ind");
 assert.deepEqual(studies.map(s=>s.market+'/'+s.frame),['xau/15m','xau/1h','xag/4h']);
 assert.deepEqual(studies.map(s=>s.list.map(v=>v.t+v.n).join(',')),expected);
}
test('Spoken reference span translates periods exactly before approval',()=>compare24('E M A twenty matching panel two span',['ema80','ema20','ema5']));
test('Double a period at each successively longer interval',()=>compare24('EMA ten doubling by interval',['ema10','ema20','ema40']));
test('Alternate two spoken periods across the panel order',()=>compare24('EMA ten alternating with fifty by panel',['ema10','ema50','ema10']));
test('Reference interval separates short and long chart assignments',()=>compare24('EMA ten for panels shorter than panel two plus ATR nine for panels longer than panel two plus RSI fourteen for remaining charts',['ema10','rsi14','atr9']));
test('Scope a study to multi-interval markets and apply fallback to standalone markets',()=>compare24('EMA ten for markets with multiple intervals plus RSI fourteen for remaining charts',['ema10','ema10','rsi14']));
test('Do not queue out-of-range, ambiguous or fractional spoken comparison periods',()=>{
 for(const rule of ['EMA ten matching panel two span','EMA twenty matching panel four span','EMA five hundred doubling by interval','EMA ten alternating with ten by panel','EMA twenty for panels shorter than panel four plus RSI fourteen for remaining charts'])
 assert.equal(Tasks24.plan(grid24+rule)[0].do,'previewIssue',rule);
});
async function aloud24(text){
 const f=await talk24();f.live.reply(text);const result=f.spoken.join(' ');f.live.dispose();return result;
}
test('Talk uses explicit month names for valid replay dates without rolling invalid dates',async()=>{
 assert.equal(await aloud24('Replay 2024-02-29 and 2025-02-29'),'Replay February 29, 2024 and 2025-02-29.');
});
test('Spoken UTC times distinguish midnight, noon and minutes below ten',async()=>{
 assert.equal(await aloud24('00:00 UTC, 12:00 UTC, 13:05 UTC'),'midnight U T C, noon U T C, 1 oh 5 P M U T C.');
});
test('Talk separates compact indicator periods without treating ordinary fractions as study lists',async()=>{
 assert.equal(await aloud24('EMA 10/20/50 and RSI 9/14, progress 1/2'),'EMA 10, 20 and 50 and RSI 9 and 14, progress 1/2.');
});
test('Spoken thresholds preserve inclusive versus exclusive comparisons',async()=>{
 assert.equal(await aloud24('RSI>=70 and RSI<30'),'RSI at least 70 and RSI less than 30.');
});
test('Spoken signs survive compact chart labels and percentages',async()=>{
 assert.equal(await aloud24('Move:-0.25%,change=+1.5%'),'Move: minus 0.25 percent,change= plus 1.5 percent.');
});
test('Talk distinguishes basis points from percentages',async()=>{
 assert.equal(await aloud24('1 bp versus 25 bps and 0.25%'),'1 basis point versus 25 basis points and 0.25 percent.');
});
test('Talk resolves compact currency pairs without changing unrelated codes',async()=>{
 assert.equal(await aloud24('EURUSD versus GBPJPY and ABCDEF'),'euro dollar versus pound yen and ABCDEF.');
});
test('Talk expands compact comparison intervals while preserving capital M',async()=>{
 assert.equal(await aloud24('15m/1h/4h and 1d/2w, 1M'),'15 minutes and 1 hour and 4 hours and 1 day and 2 weeks, 1M.');
});
async function busy24(throws=false){
 const b={busy:false,stops:0};
 const f=await talk24(false,{busy:()=>b.busy,stop:()=>{b.stops++;if(throws)throw Error('internal details')}});
 b.busy=true;
 const advance=async n=>{for(let i=0;i<n;i++){const timer=f.scheduled.get(50);if(!timer)break;f.scheduled.delete(50);timer();await f.flush()}};
 return {...f,b,advance};
}
test('Playback controls run immediately without aborting unrelated page work',async()=>{
 const f=await busy24();assert.match(await f.voice('Keep spoken replies short'),/One sentence/);
 assert.equal(f.b.stops,0);assert.deepEqual(f.asked,[]);assert.ok(!f.scheduled.has(50));f.live.dispose();
});
test('Stop releases the live microphone without waiting for the page to finish cancelling',async()=>{
 const f=await busy24();await f.voice('stop');assert.equal(f.b.stops,1);assert.ok(!f.scheduled.has(50));
 f.b.busy=false;await f.voice('show gold');assert.deepEqual(f.asked,['show gold']);f.live.dispose();
});
test('Busy page rejects voice command with feedback after a second rather than sending twice',async()=>{
 const f=await busy24();await f.voice('add RSI 14');await f.advance(20);
 assert.match(f.spoken.join(' '),/could not start/);assert.deepEqual(f.asked,[]);assert.equal(f.b.stops,1);
 f.b.busy=false;await f.voice('show gold');assert.deepEqual(f.asked,['show gold']);f.live.dispose();
});
test('Cancellation exception cannot disable subsequent spoken answers or expose internals',async()=>{
 const f=await busy24(true);const result=await f.voice('show silver');assert.match(result,/could not start/);assert.doesNotMatch(result,/internal/);
 f.b.busy=false;assert.equal(await f.voice('show gold'),'Done.');f.live.dispose();
});
test('Exhausted spoken continuation does not trigger an unrelated new page request',async()=>{
 const f=await talk24();f.live.reply('The chart is ready.');assert.match(await f.voice('Go on.'),/no more/);
 assert.deepEqual(f.asked,[]);await f.voice('Tell me more about gold');assert.deepEqual(f.asked,['Tell me more about gold']);f.live.dispose();
});
test('A pending cancellation cannot start a command after account access disappears',async()=>{
 let alive=true,busy=false;
 const f=await talk24(false,{alive:()=>alive,busy:()=>busy,stop:()=>{}});busy=true;
 await f.voice('add EMA 20');alive=false;busy=false;f.scheduled.get(50)();await f.flush();assert.deepEqual(f.asked,[]);assert.deepEqual(f.spoken,[]);f.live.dispose();
});
test('Mute withdraws a recognized request that is still waiting for the previous task',async()=>{
 const f=await busy24();await f.voice('show silver');f.mute();f.b.busy=false;await f.advance(1);
 assert.deepEqual(f.asked,[]);f.mute();await f.voice('show gold');assert.deepEqual(f.asked,['show gold']);f.live.dispose();
});
function prepare24(){
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const f={calls:[],timers:new Map(),identityReady:true,disposed:false,AbortController,stop:{hidden:true},planning:null};
 f.setTimeout=(cb,ms)=>{f.timers.set(ms,cb);return ms};f.clearTimeout=id=>f.timers.delete(id);
 f.window={AureumPetDesk:{mood:()=>new Promise(resolve=>{f.calls.push('context');f.context=resolve})}};
 f.vault={begin:()=>new Promise((resolve,reject)=>{f.calls.push('chat');f.chat=resolve;f.reject=reject})};
 f.start=runInNewContext('('+src.slice(src.indexOf('async function prepareTalk('),src.indexOf(' async function getPlan('))+')',f);
 return f;
}
test('Talk overlaps optional market context with opening chat without exposing the request',async()=>{
 const f=prepare24(),p=f.start('hello');await new Promise(r=>setImmediate(r));
 assert.deepEqual(f.calls,['chat','context']);f.context('synthetic context');f.chat(true);
 const ready=await p;assert.equal(ready.firstSaved,true);assert.equal(ready.now,'synthetic context');assert.equal(f.timers.size,0);
});
test('Slow optional market data cannot hold up a voice plan beyond the 180ms budget',async()=>{
 const f=prepare24(),p=f.start('hello');f.chat(false);f.timers.get(180)();const ready=await p;
 assert.equal(ready.now,'');assert.equal(ready.firstSaved,false);f.context('late');assert.equal(ready.now,'');
});
test('Stop cancels voice preparation before the planner even if chat is opening',async()=>{
 const f=prepare24(),p=f.start('hello');assert.equal(f.stop.hidden,false);f.planning.abort();f.chat(true);
 assert.equal(await p,null);assert.equal(f.planning,null);assert.equal(f.stop.hidden,true);
});
test('Account loss during preparation discards the prompt and optional context',async()=>{
 const f=prepare24(),p=f.start('hello');f.chat(true);await new Promise(r=>setImmediate(r));
 f.identityReady=false;f.context('sample');assert.equal(await p,null);
});
test('Chat opening failure provides a fixed spoken notice without reading error details',async()=>{
 const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const f={working(){},live:{on:()=>true,reply:t=>f.words=t},disposed:false,identityReady:true,small:false,offerHelp(){},input:{focus(){}},status:{},prepareTalk:async()=>{throw Error('private details')}};
 const ask=runInNewContext('(async function(q){'+src.slice(src.indexOf('working(true);let firstSaved=false,talkInput;'),src.indexOf('  const exactRetry='))+'})',f);
 await ask('sample');assert.match(f.words,/could not open the chat/);assert.doesNotMatch(f.words,/private details/);
});
test('A spoken stop overtakes a stalled earlier transcription and prevents stale edits',async()=>{
 const f=await talk24();f.speak();await f.voice('Stop!');assert.ok(f.requests[0].signal.aborted);assert.equal(f.live.on(),true);
 f.requests[0].finish('clear marks');await f.flush();assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Hang up is not concatenated with a partly recognized chart request',async()=>{
 const f=await talk24();await f.voice('Show gold on');await f.voice('Hang up');assert.equal(f.live.on(),false);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Discard pending speech without cancelling independent page work',async()=>{
 const f=await busy24();f.speak();await f.voice('Discard that request');assert.equal(f.b.stops,0);
 assert.ok(f.requests[0].signal.aborted);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Unfinished chart edits ask for clarification instead of submitting a partial instruction',async()=>{
 const f=await talk24();await f.voice('Remove RSI and');f.scheduled.get(1300)();await f.flush();
 assert.match(f.spoken.join(' '),/unfinished/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Retry notices do not replace the answer when the user asks to hear it again',async()=>{
 const f=await talk24();f.live.reply('Gold is visible.');await f.voice('');assert.equal(await f.voice('Repeat'),'Gold is visible.');f.live.dispose();
});
test('Overlong continuous command discards both the cutoff and its tail until silence',async()=>{
 const f=await talk24();for(let i=0;i<1500;i++)f.feed(.08,1);for(let i=0;i<35;i++)f.feed(0,0);
 assert.equal(f.requests.length,0);assert.match(f.spoken.join(' '),/too long/);await f.voice('open gold');assert.deepEqual(f.asked,['open gold']);f.live.dispose();
});
test('Backlogged voice input cannot accumulate unlimited uploads or submit partial actions',async()=>{
 const f=await talk24();for(let i=0;i<5;i++)f.speak();assert.equal(f.requests.length,4);assert.ok(f.requests.every(r=>r.signal.aborted));
 assert.match(f.spoken.join(' '),/Too many phrases/);await f.voice('show silver');assert.deepEqual(f.asked,['show silver']);f.live.dispose();
});
async function loss24(){
 const audio=[],player={quiet(){},aloud(t,done){audio.push(t);done(t!=='Second.'||!!this.fixed);return true}};
 const f=await talk24(false,{player});audio.length=0;f.live.reply('First. Second. Third.');
 return {...f,audio,player};
}
test('Silent playback returns to listening without waiting through artificial reading delays',async()=>{
 const f=await loss24();assert.deepEqual(f.audio,['First.','Second.']);
 assert.equal(f.elements.find(e=>e.className==='ac-live-cap').textContent,'Second. Third.');
 f.speak();assert.equal(f.requests.length,1);f.live.dispose();
});
test('Recover missing audio from its failed sentence without repeating the page task',async()=>{
 const f=await loss24();f.player.fixed=true;f.audio.length=0;await f.voice('Resume missed audio');
 assert.deepEqual(f.audio,['Second.','Third.']);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Queued output stops at the account boundary',async()=>{
 let alive=true,hold;const audio=[],player={quiet(){},aloud(t,done){audio.push(t);if(t==='First.')hold=done;else done(true);return true}};
 const f=await talk24(false,{player,alive:()=>alive});audio.length=0;f.live.reply('First. Second.');alive=false;hold(true);f.live.reply('New.');
 assert.deepEqual(audio,['First.']);f.live.dispose();
});
test('Studio waits for first playback before fetching another sentence',async()=>{
 const f=await talk24();f.live.offer({hear:true,say:true});f.live.reply('First. Second.');
 assert.equal(f.requests.length,1);f.live.dispose();
});
test('Interrupting the studio aborts outstanding speech requests',async()=>{
 const f=await talk24();f.live.offer({hear:true,say:true});f.live.reply('First. Second.');
 const signal=f.requests[0].signal;assert.equal(signal.aborted,false);f.live.end();assert.equal(signal.aborted,true);f.live.dispose();
});
async function replay24(when,expected,charts='gold one hour'){
 const calls=[],env={now:()=>new Date(2026,0,8,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>Tasks24.run(Tasks24.plan(q),env);
 const preview=await run('preview replay series for '+charts+' on '+when);
 assert.deepEqual(calls,[]);assert.equal(preview.ok,!!expected,preview.text);if(!expected)return;
 for(const date of expected){const result=await run('apply next replay');assert.ok(result.ok,result.text);assert.equal(calls.at(-1).date,date);}
 assert.equal(calls.filter(s=>s.off).length,expected.length-1);return calls.filter(s=>s.date);
}
test('Spoken replay list shares month and year across three days',()=>replay24('December 1, 3 and 5, 2025',['2025-12-01','2025-12-03','2025-12-05']));
test('Pair opening and closing weekdays of a weekend-bounded month',()=>replay24('first and last weekdays of November 2025',['2025-11-03','2025-11-28']));
test('Week comparison uses Monday through Sunday even when reference is Sunday',()=>replay24('Monday and Friday of the week of December 7, 2025',['2025-12-01','2025-12-05']));
test('Strictly following named weekdays exclude the same anchor weekday',()=>replay24('three Fridays after December 5, 2025',['2025-12-12','2025-12-19','2025-12-26']));
test('Quarter start sequence crosses a year boundary',()=>replay24('quarter starts from 2025 Q3 for three quarters',['2025-07-01','2025-10-01','2026-01-01']));
test('Count back weekly from an inclusive spoken end date',()=>replay24('two weekly dates ending 20 December 2025',['2025-12-13','2025-12-20']));
test('Spoken mixed intervals and explicit month names map to corresponding charts',async()=>{
 const starts=await replay24('November 20, 2025 and December 1, 2025 respectively',['2025-11-20','2025-12-01'],'gold fifteen minutes versus silver four hours');
 assert.deepEqual(starts.map(s=>[s.market,s.frame]),[['xau','15m'],['xag','4h']]);
});
test('Replay calendar refuses ambiguous or invalid anchors before touching the chart',async()=>{
 for(const q of ['December 30 and 32, 2025','two Mondays after February 29, 2025','three weekly dates ending 01/02/2025','December 1 and 1, 2025','two Fridays after January 7, 2026'])await replay24(q);
});
async function dated24(rule,expected,dates='December 12, 1 and 5, 2025'){
 const calls=[],env={now:()=>new Date(2026,0,8,12).getTime(),load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'}};
 const run=q=>Tasks24.run(Tasks24.plan(q),env);
 const preview=await run('preview replay series for gold one hour on '+dates+' using '+rule);
 assert.deepEqual(calls,[]);assert.equal(preview.ok,!!expected,preview.text);if(!expected)return;
 for(const n of expected){const r=await run('apply next replay');assert.ok(r.ok,r.text);assert.equal(calls.at(-1).list[0].n,n);}
}
test('Order replay study periods by actual date while preserving requested start order',()=>dated24('EMA from 10 to 30 by date',[30,10,20]));
test('Assign before, on and after an explicit calendar event',()=>dated24('EMA twenty before December 5, 2025 plus RSI fourteen on December 5, 2025 plus ATR nine after December 5, 2025',[9,20,14]));
test('Select a replay month using resolved offsets across year end',()=>dated24('EMA 20 in January 2026 plus ATR 9 for remaining replays',[9,9,20],'three weekly dates from December 22, 2025'));
test('Weekday filter excludes other days in a non-chronological series',()=>dated24('E M A twenty for Fridays plus ATR nine for remaining replays',[20,9,20]));
test('Apply baseline to earliest and latest dates independent of position',()=>dated24('EMA 20 for chronological endpoints plus ATR 9 for remaining replays',[20,20,9]));
test('Target starts after a calendar gap including exact threshold',()=>dated24('EMA 20 for starts after gaps of at least 7 days plus RSI 14 for remaining replays',[20,14,14]));
test('Invalid replay assignments stay unqueued',async()=>{
 for(const s of ['EMA 20 for after February 29, 2025','EMA from 10 to 15 by date','EMA 20 for Wednesdays plus ATR 9 for remaining replays'])await dated24(s);
});
test('Short voice timeout returns control even if transport ignores cancellation',async()=>{
 const f=await talk24();f.speak();f.scheduled.get(8000)();await f.flush();
 assert.match(f.spoken.join(' '),/timed out/);assert.ok(f.requests[0].signal.aborted);
 f.requests[0].finish('clear all');await f.flush();assert.deepEqual(f.asked,[]);
 await f.voice('show gold');assert.deepEqual(f.asked,['show gold']);f.live.dispose();
});
test('Longer requests keep the full transcription window',async()=>{
 const f=await talk24();for(let i=0;i<240;i++)f.feed(.08,12);for(let i=0;i<31;i++)f.feed(0,0);
 assert.ok(f.scheduled.has(20000));assert.ok(!f.scheduled.has(8000));f.live.dispose();
});
test('Offline Talk uses device feedback, skips voice uploads and recovers on the next connected turn',async()=>{
 let nav;const f=await talk24(false,{setup:w=>{nav=w.navigator;nav.onLine=false}});f.live.offer({hear:true,say:true});
 f.speak();await f.flush();assert.match(f.spoken.join(' '),/offline/);assert.equal(f.requests.length,0);
 nav.onLine=true;await f.voice('show gold');assert.deepEqual(f.asked,['show gold']);f.live.dispose();
});
test('Rate limit uses service retry delay and avoids repeated audio uploads',async()=>{
 const f=await talk24();f.live.offer({hear:true,say:true});f.speak();f.requests[0].finish('not for speech',429,'17');await f.flush();
 assert.match(f.spoken.join(' '),/17 seconds/);assert.doesNotMatch(f.spoken.join(' '),/not for speech/);
 f.scheduled.get(260)();f.speak();await f.flush();assert.equal(f.requests.length,1);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Oversize voice input gives actionable feedback instead of retrying the same recording',async()=>{
 const f=await talk24();f.speak();f.requests[0].finish('ignored',413);await f.flush();
 assert.match(f.spoken.join(' '),/split the request/);assert.deepEqual(f.asked,[]);f.live.dispose();
});
test('Connection failure prompts a fresh turn without speaking raw transport errors',async()=>{
 const f=await talk24(false,{setup:w=>{w.fetch=async()=>{throw Error('private context')}}});f.speak();await f.flush();
 assert.match(f.spoken.join(' '),/connection dropped/);assert.doesNotMatch(f.spoken.join(' '),/private context/);f.live.dispose();
});
async function correct24(q,expected,studies=[]){
 const calls=[],env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(calls),desk:s=>{calls.push(s);return 'OK'},chart:(market,frame)=>{calls.push({do:'chart',market,frame});return 'OK'}};
 const run=text=>Tasks24.run(Tasks24.plan(text),env);
 const r=await run(q);assert.deepEqual(calls,[]);
 if(expected instanceof RegExp){assert.equal(r.ok,false);assert.match(r.text,expected);return;}
 assert.ok(r.ok,r.text);const applied=await run('apply chart setup');assert.ok(applied.ok,applied.text);
 assert.deepEqual(calls.filter(x=>x.do==='chart').map(x=>x.market+'/'+x.frame),[expected]);
 assert.deepEqual(calls.filter(x=>x.do==='ind').flatMap(s=>s.list.map(x=>x.t+x.n)),studies);
}
test('Correct a spoken interval before changing the chart',()=>correct24('Show gold one hour, no, make that four hours.','xau/4h'));
test('Correct market and retain attached study in a pending preview',()=>correct24('Show gold 15m with EMA twenty, actually silver','xag/15m',['ema20']));
test('Replace one named indicator period without losing its companion',()=>correct24('Open gold one hour with RSI fourteen and EMA 20, correction EMA fifty','xau/1h',['rsi14','ema50']));
test('Do not open multiple panels for a spoken alternative',()=>correct24('Show gold 1h or silver 4h',/Choose one chart/));
test('Explicit exclusion never opens the excluded timeframe',()=>correct24('Show gold 15m not 1h',/only the chart/));
test('Reject ambiguous or compound corrections without applying the original request',async()=>{
 for(const q of ['Show gold 15m with EMA 20 and EMA 50 correction EMA 30','Show gold 1h actually silver actually gold','Open silver 4h correction gold and buy oil'])await correct24(q,/repeat the corrected/);
});
const draft24='Show gold one hour with EMA twenty and EMA fifty and ATR ten, correction ';
test('Skip one named period while preserving its sibling and the other indicator',()=>correct24(draft24+'skip EMA fifty','xau/1h',['ema20','atr10']));
test('Correct a single study across families without losing its neighbors',()=>correct24(draft24+'replace EMA fifty with SMA thirty','xau/1h',['ema20','sma30','atr10']));
test('Retain only one study family across multiple periods',()=>correct24(draft24+'keep only EMA','xau/1h',['ema20','ema50']));
test('Append a forgotten indicator to the corrected draft',()=>correct24(draft24+'also add RSI fourteen','xau/1h',['ema20','ema50','atr10','rsi14']));
test('Scale all requested periods to preserve nominal spans on an interval correction',()=>correct24(draft24+'fifteen minutes keeping study spans','xau/15m',['ema80','ema200','atr40']));
test('Reject corrections with collisions, missing references or approximate spans',async()=>{
 for(const q of ['also add ATR ten','skip RSI nine','replace EMA twenty with EMA fifty','four hours keeping study spans','keep only SMA','replace EMA fifty with buy gold'])await correct24(draft24+q,/repeat the corrected/);
});
