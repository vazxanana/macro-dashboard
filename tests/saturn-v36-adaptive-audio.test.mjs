import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
async function voiceSession36(fail=false,options={}){
 const elements=[];const el=()=>({dataset:{},style:{setProperty(){}},append(...a){this.children=a},prepend(){},setAttribute(){},toggleAttribute(){},remove(){}});
 let port;const asked=[],requests=[];const spoken=[],scheduled=new Map(),track={addEventListener(){},stop(){}};
 const w={AureumPetTasks:Tasks36,document:{createElement(){const e=el();elements.push(e);return e}},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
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
 const speak=()=>{for(let i=0;i<80;i++)port.onmessage({data:{rms:i<25?.09:0,pcm:new Int16Array(340)}});};
 if(!options.manual)await start();
 const voice=async text=>{scheduled.get(260)?.();spoken.length=0;speak();requests.at(-1).finish(text);await flush();return spoken.join(' ');};
 return {live,asked,requests,spoken,flush,start,speak,voice,track,scheduled,elements,tap:()=>form.children[0].onclick(),mute:()=>elements.find(e=>e.className==="ac-live-mute").onclick(),feed:(r,x)=>port.onmessage({data:{rms:r,pcm:new Int16Array(340).fill(x)}})};
}
import {createRequire} from 'node:module';
const Tasks36=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function players36(){
 let host,now=0;const studio=[],device=[];
 const f=await voiceSession36(false,{setup:w=>{
  host=w;w.performance={now:()=>now};w.atob=atob;
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  w.speechSynthesis={getVoices:()=>[{localService:true,voiceURI:'dev',lang:'en-US'}],cancel(){},speak:u=>{device.push(u.text);now+=50;u.onstart();u.onend()}};
  const hear=w.fetch;w.fetch=async (url,o)=>{
   const req=JSON.parse(o.body);if(req.do!=='say')return hear(url,o);
   if(req.text.includes('delayed'))return new Promise(resolve=>{w.release=()=>resolve({ok:true,json:async()=>({audio:'AA=='})})});
   studio.push(req.text);now+=620;return {ok:true,json:async()=>({audio:'AA=='})};
  };
  w.AudioContext.prototype.decodeAudioData=async()=>({duration:.1});
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},start(){const s=this;queueMicrotask(()=>s.onended?.())},stop(){}});
 },ask:async q=>'Result for '+q+'.'});
 f.live.offer({hear:true,say:true});

 return {...f,studio,device,host};
}
test('Adaptive startup switches the first sentence after measured evidence and respects turning it off',async()=>{
 const f=await players36();
 for(const q of ['Show gold','Show silver','Show oil','Use fast local voice','Show gold','Show silver','Show oil','Switch back to usual playback','Adapt voice startup'])await f.voice(q);
 assert.match(f.studio.at(-1),/Adaptive startup is on.*device voice/);
 await f.voice('Show copper');assert.match(f.device.at(-1),/copper/);
 await f.voice('Stop adapting voice startup');await f.voice('Show platinum');assert.match(f.studio.at(-1),/platinum/);
 f.live.dispose();
});
test('Local-only playback stays local while adaptation is enabled and timing is reset',async()=>{
 const f=await players36();await f.voice('Use fast local voice');const n=f.studio.length;
 for(const q of ['Adapt voice startup','Show oil','Reset talk timing','Explain voice startup'])await f.voice(q);
 assert.match(f.device.at(-1),/Local voice takes priority/);assert.equal(f.studio.length,n);f.live.dispose();
});
test('Slow studio fallback fires at 450 ms, suppresses late audio and preserves studio for later turns',async()=>{
 const f=await players36();
 for(const q of ['Show gold','Show silver','Show oil','Adapt voice startup','Show delayed'])await f.voice(q);
 assert.equal(f.device.length,0);assert.equal(typeof f.scheduled.get(450),'function');
 f.scheduled.get(450)();await f.flush();assert.match(f.device.at(-1),/delayed/);
 f.host.release();await f.flush();assert.equal(f.device.length,1);
 await f.voice('Show zinc');assert.match(f.studio.at(-1),/zinc/);f.live.dispose();
});
test('Spoken goal routine comparison reaches chart tasks even with no chart samples',async()=>{
 const f=await voiceSession36();
 await f.voice('Compare routines for my goals');
 assert.deepEqual(f.asked,['Compare routines for my goals']);f.live.dispose();
});
