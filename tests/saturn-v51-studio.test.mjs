import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {talk35} from './helpers/talk.mjs';
const code=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(t,opt={}){
 const timers=new Map(),calls=[],decodes=[],starts=[],done=[],writes=[],removed=[],contexts=[];
 let wake,release,resumes=0;
 class Context{
  constructor(){this.state=opt.sleep?'suspended':'running';contexts.push(this);}
  resume(){resumes++;return new Promise(resolve=>{wake=()=>{this.state='running';resolve()}})}
  async decodeAudioData(bytes){
   decodes.push(bytes);
   if(opt.delay)await new Promise(resolve=>release=resolve);
   if(opt.bad)throw Error();
   return {duration:opt.duration??1};
  }
  createBufferSource(){return {connect(){},start(){starts.push(this)},stop(){this.stopped=true},disconnect(){this.disconnected=true}}}
  async close(){this.state='closed'}
 }
 const w={module:{exports:{}},AudioContext:opt.unavailable?undefined:Context,atob,Response,AbortController,
  caches:{open:async()=>({match:async()=>opt.hit?new Response('damaged'):null,put:async key=>writes.push(key),delete:async key=>removed.push(key)})},
  setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)},
  fetch:async (url,args)=>{calls.push(args);return {ok:true,json:async()=>({audio:opt.audio??'AA=='})}}};
 w.window=w;runInNewContext(code,w);
 const player=w.module.exports.studio('test',['Welcome.']);
 t.after(()=>player.close());
 const play=async(text='Private.',rate=1,started)=>{player.speak(text,rate,v=>done.push(v),started);await flush()};
 return {player,play,done,calls,decodes,starts,writes,removed,contexts,timers,wake:()=>wake(),release:()=>release(),resumes:()=>resumes};
}
test('short replies replay with no download or decode after interruption, rate changes remain separate',async t=>{
 const f=fixture(t);await f.play();f.player.quiet();await f.play();
 assert.equal(f.calls.length,1);assert.equal(f.decodes.length,1);assert.equal(f.starts.length,2);
 await f.play('Private.',1.2);assert.equal(f.calls.length,2);assert.equal(f.decodes.length,2);assert.deepEqual(f.writes,[]);
});
test('decoded cache evicts least recently played replies and never keeps long buffers',async t=>{
 const opt={},f=fixture(t,opt);
 for(const text of ['a','b','c','a','d','b'])await f.play(text);
 assert.equal(f.decodes.length,5);assert.equal(f.calls.length,4);
 opt.duration=21;await f.play('long');await f.play('long');assert.equal(f.decodes.length,7);
});
test('reset discards raw and decoded audio',async t=>{
 const f=fixture(t);await f.play();f.player.reset();await f.play();
 assert.equal(f.decodes.length,2);assert.equal(f.calls.length,2);
});
test('resume overlaps decode and shares one pending wake',async t=>{
 const f=fixture(t,{sleep:true});f.player.wake();await f.play();
 assert.equal(f.resumes(),1);assert.equal(f.decodes.length,1);assert.equal(f.starts.length,0);assert.deepEqual(f.done,[]);
 f.wake();await flush();assert.equal(f.starts.length,1);
});
test('startup deadline wins over delayed wake without late sound',async t=>{
 const f=fixture(t,{sleep:true});await f.play();
 [...f.timers.keys()][0]();f.wake();await flush();assert.deepEqual(f.done,[null]);assert.equal(f.starts.length,0);
});
test('closed context is recreated, replacing ongoing playback detaches its source',async t=>{
 const f=fixture(t);await f.play();const stale=f.starts[0].onended;
 f.contexts[0].state='closed';await f.play('another');stale();
 assert.equal(f.contexts.length,2);assert.ok(f.starts[0].stopped&&f.starts[0].disconnected);
 assert.deepEqual(f.done,[]);f.starts[1].onended();assert.deepEqual(f.done,[true]);
});
test('a cancelled slow decode cannot refill memory after reset',async t=>{
 const opt={delay:true},f=fixture(t,opt);await f.play();f.player.reset();f.release();await flush();
 assert.equal(f.starts.length,0);opt.delay=false;await f.play();assert.equal(f.decodes.length,2);
});
test('a failed player-start observer never causes double playback',async t=>{
 const f=fixture(t);await f.play('ok',1,()=>{throw Error()});
 assert.ok(f.player.active());assert.deepEqual(f.done,[]);f.starts[0].onended();assert.deepEqual(f.done,[true]);
});
for(const [name,case1] of [['invalid bytes',{bad:true}],['empty response',{audio:''}],['zero duration',{duration:0}],['infinite duration',{duration:Infinity}]])test(name+' can be retried without replaying damaged data',async t=>{
 const f=fixture(t,case1);await f.play('Welcome.');assert.deepEqual(f.done,[null]);assert.equal(f.writes.length,0);
 Object.assign(case1,{bad:false,audio:'AA==',duration:1});await f.play('Welcome.');
 assert.equal(f.calls.length,2);assert.equal(f.starts.length,1);assert.equal(f.writes.length,1);
});
test('corrupt public phrase is removed from persistent cache',async t=>{
 const f=fixture(t,{bad:true,hit:true});await f.play('Welcome.');assert.equal(f.removed.length,1);assert.equal(f.calls.length,0);
});
test('unavailable audio context goes straight to fallback without remote synthesis',async t=>{
 const f=fixture(t,{unavailable:true});await f.play();assert.deepEqual(f.done,[null]);assert.equal(f.calls.length,0);
});
test('late arriving reply prepares during active playback and stops with Talk',async t=>{
 const calls=[],sources=[];
 const f=await talk35(false,{setup:w=>{
  w.atob=atob;w.fetch=async(_,args)=>{calls.push(JSON.parse(args.body).text);return {ok:true,json:async()=>({audio:'AA=='})}};
  w.AudioContext.prototype.decodeAudioData=async()=>({duration:1});
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},start(){sources.push(this)},stop(){this.stopped=true}});
 }});
 t.after(()=>f.live.dispose());f.live.offer({hear:true,say:true});f.live.reply('First.');await f.flush();
 f.live.reply('Second.');await f.flush();assert.deepEqual(calls,['First.','Second.']);assert.equal(sources.length,1);
 sources[0].onended();await f.flush();assert.equal(sources.length,2);assert.equal(calls.length,2);
 f.live.end();assert.ok(sources[1].stopped);
});
test('clearing replay history evicts private studio data inside the same call',async t=>{
 let requests=0,decodes=0;
 const f=await talk35(false,{setup:w=>{
  w.atob=atob;w.fetch=async()=>{requests++;return {ok:true,json:async()=>({audio:'AA=='})}};
  w.AudioContext.prototype.decodeAudioData=async()=>{decodes++;return {duration:.5}};
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},start(){queueMicrotask(()=>this.onended?.())},stop(){}});
 }});
 t.after(()=>f.live.dispose());f.live.offer({hear:true,say:true});
 const play=async()=>{f.live.reply('Private phrase.');await f.flush();f.scheduled.get(260)?.()};
 await play();await play();assert.equal(requests,1);
 f.elements.find(e=>e.dataset.action==='erase').onclick();
 await play();assert.equal(requests,2);assert.equal(decodes,2);
});
for(const [name,frames,soft] of [
 ['offset frame',[Int16Array.of(70,-32768,32767,42).subarray(1,3)],false],
 ['mixed frames',[Int16Array.of(-123,33),[1.6,0],Int16Array.of(-6)],false],
 ['boosted quiet speech',[Int16Array.of(-146,140,0)],true],
 ['full volume soft-mode speech',[Int16Array.of(-20000,700)],true],
 ['long capture',Array.from({length:1000},(_,i)=>new Int16Array(320).fill(i-50)),false]
])test('WAV preserves '+name+' on both conversion paths',()=>{
 const expected=frames.flatMap(f=>Array.from(f)).map(x=>Math.round(x*(name==='boosted quiet speech'?4:1)));
 const b=Buffer.alloc(44+expected.length*2);expected.forEach((x,i)=>b.writeInt16LE(x,44+i*2));
 for(const native of [false,true]){
  const w={module:{exports:{}},btoa,encode:b=>Buffer.from(b).toString('base64')};w.window=w;
  runInNewContext('Uint8Array.prototype.toBase64='+(native?'function(){return encode(this)}':'undefined')+';'+code,w);
  const output=Buffer.from(w.module.exports.wav(frames,soft),'base64');
  assert.equal(output.readUInt32LE(40),b.length-44);
  assert.ok(output.subarray(44).equals(b.subarray(44)));
 }
});
test('local switch during public cache lookup prevents a new synthesis request',async()=>{
 let permitted=true,calls=0,done;
 const w={module:{exports:{}},AbortController,atob,clearTimeout,setTimeout,AudioContext:class{state='running';async close(){}},
 caches:{open:async()=>({match:async()=>{permitted=false}})},fetch:async()=>{calls++;throw Error()}};
 w.window=w;runInNewContext(code,w);
 const p=w.module.exports.studio('test',['Hello'],()=>true,()=>permitted);
 p.speak('Hello',1,v=>done=v);await flush();assert.equal(done,null);assert.equal(calls,0);p.close();
});
for(const word of ['Five.','Delete everything.'])test('short chart answer uses adaptive playback only when validated, '+word,async t=>{
 const device=[],studio=[],order=[];let now=0;
 const f=await talk35(false,{frameSize:320,setup:w=>{
  w.performance={now:()=>now};w.atob=atob;
  w.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  w.speechSynthesis={getVoices:()=>[{localService:true,voiceURI:'dev',lang:'en-US'}],cancel(){},speak:u=>{order.push("device");device.push(u.text);now+=50;u.onstart();u.onend()}};
  const hear=w.fetch;w.fetch=async (url,o)=>{
   const req=JSON.parse(o.body);if(req.do!=='say')return hear(url,o);
   order.push("studio");studio.push(req.text);now+=620;return {ok:true,json:async()=>({audio:'AA=='})};
  };
  w.AudioContext.prototype.decodeAudioData=async()=>({duration:.1});
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},start(){const s=this;queueMicrotask(()=>s.onended?.())},stop(){}});
 },ask:async q=>'Result for '+q+'.'});
 t.after(()=>f.live.dispose());f.live.offer({hear:true,say:true});
 for(const q of ['Show gold','Show silver','Show oil','Use fast local voice','Show gold','Show silver','Show oil','Switch back to usual playback','Adapt voice startup','Set up gold one hour with EMA 20 and ATR'])await f.voice(q);
 f.scheduled.get(260)?.();order.length=device.length=studio.length=0;
 const before=f.requests.length,asked=f.asked.length;
 for(let i=0;i<30;i++)f.feed(.001,33);
 for(const x of [540,810,1090,970,720,810,690,520])f.feed(x/32768,x);
 assert.equal(f.requests.length,before);
 for(let i=0;i<30;i++)f.feed(.001,33);
 assert.equal(f.requests.length,before+1);f.requests.at(-1).finish(word);await f.flush();
 assert.equal(f.asked.length,asked);
 if(word==='Five.'){assert.ok(device.length);assert.equal(order[0],'device')}
 else {assert.equal(device.length,0);assert.ok(studio.length)}
});
