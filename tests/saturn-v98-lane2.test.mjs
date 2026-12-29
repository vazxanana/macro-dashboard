import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');

function device(t,{cost=0,hidden=false}={}){
 let time=0,id=0;
 const jobs=new Map(),events=new Set(),starts=[],results=[],voices=[],spoken=[];
 const local={voiceURI:'local',lang:'en-GB',localService:true};
 const timer=(fn,ms)=>{jobs.set(++id,{fn,at:time+ms});return id;};
 const host={module:{exports:{}},document:{hidden},setTimeout:timer,clearTimeout:i=>jobs.delete(i),
  SpeechSynthesisUtterance:class{},speechSynthesis:{
   getVoices(){time+=cost;return voices;},cancel(){},
   speak(u){spoken.push(u);u.onstart();},
   addEventListener(name,fn){events.add(fn);},removeEventListener(name,fn){events.delete(fn);}
  },fetch(){assert.fail('unexpected request');}};
 if(hidden){host.requestAnimationFrame=()=>0;host.cancelAnimationFrame=()=>{};}
 runInNewContext(source,host);
 const output=host.module.exports.deviceOutput(host,()=>true);
 t.after(()=>output.reset());
 const pack={natural:{state:()=>({selected:'pack'}),canStart:()=>false},
  quiet(){pack.finish(false);},aloud(text,done,start){pack.finish=done;pack.start=start;return true;}};
 return {jobs,starts,events,local,voices,spoken,output,pack,results,timer,
  say(mode=false){output.say(mode?pack:null,'Read the levels.',1,x=>results.push(x),()=>starts.push(time),mode);},
  until(end){
   for(;;){
    const next=[...jobs.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
    if(!next||next[1].at>end)break;
    jobs.delete(next[0]);time=Math.max(time,next[1].at);next[1].fn();
   }
   time=Math.max(time,end);
  }};
}
for(const hidden of [false,true])test('silent voice discovery without active frames, hidden '+hidden,t=>{
 const a=device(t,{hidden});a.say();a.timer(()=>a.voices.push(a.local),105);a.until(760);
 console.log('device',hidden,a.starts);assert.deepEqual(a.starts,[128]);
 assert.equal(a.spoken[0].voice,a.local);assert.equal(a.events.size,0);
});
test('neural deadline uses a single eligible voice snapshot',t=>{
 const a=device(t,{cost:8});a.say(true);a.timer(()=>a.voices.push(a.local),200);a.until(2100);
 console.log('neural',a.starts);assert.deepEqual(a.starts,[2008]);
 a.pack.start();a.pack.finish(true);a.spoken[0].onend();assert.deepEqual(a.results,[true]);
});
test('silent neural fallback after deadline without animation frames',t=>{
 const a=device(t);a.say('ready');a.timer(()=>a.voices.push(a.local),620);a.until(1100);
 console.log('late',a.starts);assert.deepEqual(a.starts,[642]);
});
test('cancel removes fallback timers and stale events',t=>{
 const a=device(t);a.say();const stale=[...a.events][0];a.until(75);a.output.quiet();
 a.voices.push(a.local);stale();a.until(1000);assert.deepEqual(a.starts,[]);
 assert.equal(a.jobs.size+a.events.size,0);
});
test('neural start wins once even if a voice becomes available later',t=>{
 const a=device(t);a.say('ready');a.until(500);a.pack.start();a.voices.push(a.local);a.until(1050);
 assert.deepEqual(a.starts,[500]);a.pack.finish(true);assert.deepEqual(a.results,[true]);assert.equal(a.jobs.size,0);
});
test('no remote or wrong language fallback while timers run',t=>{
 const a=device(t);a.say();a.voices.push({...a.local,localService:false},{...a.local,lang:'fr'});
 a.until(749);assert.deepEqual(a.results,[]);a.until(750);assert.deepEqual(a.results,[false]);assert.deepEqual(a.starts,[]);
});

async function interrupted(t,mode){
 let now=0,busy=false,stopDone,frame;
 const starts=[];
 const p=await talk35(false,{busy:()=>busy,stop(){
  if(mode==='microtask')queueMicrotask(()=>busy=false);
  if(mode==='promise')return new Promise(resolve=>stopDone=resolve);
  if(mode==='reject')return Promise.reject(new Error('private task details'));
 },setup(w){w.requestAnimationFrame=fn=>{frame=fn;return 0;};w.cancelAnimationFrame=()=>frame=null;},
 player:{quiet(){},aloud(text,done){starts.push(now);done(true);return true;}}});
 t.after(()=>p.live.dispose());
 starts.length=0;busy=true;await p.voice('Show silver');
 return {...p,starts,async release(){
  now=11;busy=false;stopDone?.();await p.flush();
  now=16;frame?.(now);await p.flush();
  now=50;p.scheduled.get(50)?.();await p.flush();
 }};
}
for(const [mode,expected] of [['microtask',0],['promise',11],['frame',16]])test('release interrupted page via '+mode,async t=>{
 const p=await interrupted(t,mode);await p.release();console.log(mode,p.starts);
 assert.deepEqual(p.asked,['Show silver']);assert.deepEqual(p.starts,[expected]);
});
test('mute beats late release',async t=>{
 const p=await interrupted(t,'promise');p.mute();await p.release();assert.deepEqual(p.asked,[]);assert.deepEqual(p.starts,[]);
});

test('WAV packs signed frame subviews without per-frame byte wrappers',()=>{
 let wrappers=0;
 const host={module:{exports:{}},btoa,Uint8Array:class extends Uint8Array{
  constructor(...args){super(...args);if(args.length===3&&args[1]===2)wrappers++;}
 }};
 runInNewContext(source,host);
 const frames=Array.from({length:80},()=>Int16Array.from([123,-32768,-1,0,32767,321]).subarray(1,5));
 const data=Buffer.from(host.module.exports.wav(frames),'base64');
 assert.equal(data.length,44+80*8);assert.equal(wrappers,0);
 for(let i=44;i<data.length;i+=8)assert.equal(data.subarray(i,i+8).toString('hex'),'0080ffff0000ff7f');
});
async function mic(t,early=true){
 const p=await talk35(false,{frameSize:320,speechChart:()=>({ready:true,market:'xau',frame:'1h',layout:1,activeChart:1})});
 t.after(()=>p.live.dispose());
 if(early)await p.voice('Enable early transcription');
 p.scheduled.get(260)?.();p.spoken.length=0;p.requests.length=0;
 const silence=n=>{for(let i=0;i<n;i++)p.feed(0,0);};
 silence(30);
 for(let i=0;i<18;i++)p.feed(i%2?.02:.04,i%2?650:1300);
 return {...p,silence};
}
test('early accented question waits for 460 ms and sends identical audio once',async t=>{
 const p=await mic(t),normal=await mic(t,false);
 p.silence(8);assert.equal(p.requests.length,1);
 p.requests[0].finish('Explain are ess eye');await p.flush();
 p.silence(14);normal.silence(22);await p.flush();
 assert.deepEqual(p.spoken,[]);assert.equal(normal.requests.length,0);
 p.silence(1);normal.silence(1);await p.flush();
 assert.match(p.spoken.join(' '),/relative strength/i);
 assert.equal(p.requests.length,1);assert.equal(normal.requests.length,1);
 assert.equal(normal.requests[0].audio,p.requests[0].audio);assert.deepEqual(p.asked,[]);
});
test('hesitation through 440 ms discards the early command and keeps the continuation',async t=>{
 const p=await mic(t);p.silence(22);
 const old=p.requests[0];old.finish('Show gold');await p.flush();
 for(let i=0;i<15;i++)p.feed(.04,1200);
 assert.ok(old.signal.aborted);p.silence(22);assert.equal(p.requests.length,1);assert.deepEqual(p.asked,[]);
 p.silence(1);assert.equal(p.requests.length,2);
 p.requests[1].finish('Explain are ess eye');await p.flush();
 assert.match(p.spoken.join(' '),/relative strength/i);assert.deepEqual(p.asked,[]);
});
test('mute cancels early recognition and ignores a late result',async t=>{
 const p=await mic(t);p.silence(8);p.mute();
 assert.ok(p.requests[0].signal.aborted);p.requests[0].finish('Show gold');p.silence(30);await p.flush();
 assert.deepEqual(p.asked,[]);assert.equal(p.requests.length,1);
});

test('a failed asynchronous stop never dispatches the waiting command',async t=>{
 const p=await interrupted(t,'reject');await p.release();assert.deepEqual(p.asked,[]);
 assert.deepEqual(p.starts,[0]);
});
