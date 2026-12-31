import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');

function bench(t){
 let now=0,id=0;
 const jobs=new Map(),voices=[],events=new Set(),states=new Set();
 const a={starts:[],results:[],spoken:[],requests:[],reads:0,states,events,voices,stops:0};
 const schedule=(fn,ms)=>{jobs.set(++id,{fn,at:now+ms});return id;};
 const clear=k=>jobs.delete(k);
 const local={voiceURI:'local',lang:'en-US',localService:true};
 a.local=local;
 class Context{
  state='suspended';
  constructor(){a.context=this;}
  resume(){return new Promise(resolve=>schedule(resolve,580));}
  addEventListener(type,fn){assert.equal(type,'statechange');states.add(fn);}
  removeEventListener(type,fn){states.delete(fn);}
  async decodeAudioData(){return {duration:1};}
  createBufferSource(){return {connect(){},stop(){},start(){a.starts.push(now);a.source=this;}};}
  async close(){this.state='closed';}
 }
 const w={module:{exports:{}},setTimeout:schedule,clearTimeout:clear,performance:{now:()=>now},
  requestAnimationFrame:fn=>schedule(()=>fn(now),16),cancelAnimationFrame:clear,
  speechSynthesis:{getVoices(){a.reads++;return voices;},cancel(){},speak(u){a.spoken.push(u);u.onstart();},
   addEventListener(type,fn){events.add(fn);},removeEventListener(type,fn){events.delete(fn);}},
  SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},atob,AbortController,AudioContext:Context,
  fetch(url,opt){a.requests.push(JSON.parse(opt.body));return new Promise(resolve=>schedule(()=>resolve({ok:true,json:async()=>({audio:'AA=='})}),40));}};
 w.window=w;runInNewContext(source,w);
 const {studio,deviceOutput}=w.module.exports;
 const device=deviceOutput(w,()=>true),player=studio('test',[]);
 t.after(()=>{device.reset();player.close();});
 const pack={natural:{state:()=>({selected:'test'}),canStart:()=>false},
  aloud(text,done,start){a.neuralStart=start;a.neuralFinish=done;return true;},quiet(){a.stops++;a.neuralFinish(false);}};
 return Object.assign(a,{device,player,schedule,
  localReply(mode=false){device.say(mode?pack:null,'Compare the bars.',1,v=>a.results.push(v),()=>a.starts.push(now),mode);},
  studioReply(){player.speak('A private reply.',1,v=>a.results.push(v));},
  running(){a.context.state='running';for(const fn of [...states])fn();},
  async until(stop){
   const flush=()=>new Promise(resolve=>setImmediate(resolve));await flush();
   for(;;){
    const next=[...jobs.entries()].sort((x,y)=>x[1].at-y[1].at)[0];
    if(!next||next[1].at>stop)break;
    const [key,job]=next;jobs.delete(key);now=job.at;job.fn();await flush();
   }
   now=stop;
  }});
}
for(const [available,expected] of [[270,320],[530,576]])test('silent device discovery at '+available+' ms',async t=>{
 const b=bench(t);b.localReply();b.schedule(()=>b.voices.push(b.local),available);
 await b.until(800);console.log('device',available,b.starts);
 assert.deepEqual(b.starts,[expected]);assert.equal(b.spoken[0].voice,b.local);
 assert.equal(b.events.size,0);assert.deepEqual(b.requests,[]);
});
for(const [mode,limit] of [['ready',450],[true,2000]])test('silent fallback after neural allowance '+limit,async t=>{
 const b=bench(t);b.localReply(mode);b.schedule(()=>b.voices.push(b.local),limit+170);
 await b.until(limit+510);console.log('fallback',limit,b.starts);
 assert.deepEqual(b.starts,[limit+192]);assert.equal(b.stops,1);
 b.neuralStart();b.neuralFinish(true);b.spoken[0].onend();
 assert.deepEqual(b.results,[true]);assert.deepEqual(b.starts,[limit+192]);
});
test('a running studio context releases decoded audio before resume settles',async t=>{
 const b=bench(t);b.studioReply();b.schedule(()=>b.running(),100);await b.until(700);
 console.log('studio',b.starts);assert.deepEqual(b.starts,[100]);
 assert.equal(b.requests.length,1);assert.equal(b.states.size,0);
 b.source.onended();assert.deepEqual(b.results,[true]);
});
import {talk35} from './helpers/talk.mjs';
test('cold speed-priority reply pays only one playback voice lookup plus the UI lookup',async t=>{
 let ms=0,reads=0,requests=0;
 const starts=[];
 const p=await talk35(false,{ask:async()=>{ms=reads=requests=0;starts.length=0;return 'Short reply.';},setup(w){
  w.atob=atob;
  w.speechSynthesis={getVoices(){ms+=8;reads++;return [{lang:'en-US',localService:true,voiceURI:'local'}];}};
  const hear=w.fetch;w.fetch=async (url,opt)=>{
   if(JSON.parse(opt.body).do!=='say')return hear(url,opt);
   requests++;ms+=100;return {ok:true,json:async()=>({audio:'AA=='})};
  };
  w.AudioContext.prototype.decodeAudioData=async()=>({duration:1});
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},stop(){},start(){
   starts.push({ms,reads,requests});queueMicrotask(()=>this.onended?.());
  }});
 }});
 t.after(()=>p.live.dispose());
 p.live.offer({hear:true,say:true});
 await p.voice('Prefer faster replies');await p.voice('Show copper');
 assert.deepEqual(starts,[{ms:116,reads:2,requests:1}]);
});
test('a remote or non-English voice cannot win and discovery still ends at 750 ms',async t=>{
 const b=bench(t);b.localReply();
 b.voices.push({...b.local,localService:false},{...b.local,lang:'fr-FR'});
 await b.until(749);assert.deepEqual(b.results,[]);
 await b.until(750);assert.deepEqual(b.results,[false]);
 const count=b.reads;assert.ok(count<=16);
 b.voices.push(b.local);await b.until(5000);
 assert.equal(b.reads,count);assert.equal(b.events.size,0);
 assert.deepEqual(b.spoken,[]);assert.deepEqual(b.requests,[]);
});
for(const mode of [false,'ready',true]){
 test('cancel removes all outstanding discovery callbacks for '+mode,async t=>{
  const b=bench(t);b.localReply(mode);await b.until(mode===true?2100:500);
  b.device.quiet();const reads=b.reads;b.voices.push(b.local);
  await b.until(6000);assert.equal(b.reads,reads);assert.equal(b.events.size,0);
  assert.deepEqual(b.starts,[]);assert.deepEqual(b.results,[]);assert.deepEqual(b.requests,[]);
 });
}
test('neural start retains the chosen player even when a local voice appears in the next frame',async t=>{
 const b=bench(t);b.localReply('ready');await b.until(520);
 b.neuralStart();const count=b.reads;
 b.voices.push(b.local);await b.until(4000);
 assert.equal(b.reads,count);assert.equal(b.stops,0);assert.deepEqual(b.spoken,[]);
 assert.deepEqual(b.starts,[520]);b.neuralFinish(true);assert.deepEqual(b.results,[true]);
});
test('a voiceschanged event still starts immediately and only once',async t=>{
 const b=bench(t);b.localReply();await b.until(275);
 b.voices.push(b.local);const event=[...b.events][0];event();event();
 await b.until(800);assert.deepEqual(b.starts,[275]);assert.equal(b.events.size,0);
 b.spoken[0].onend();assert.deepEqual(b.results,[true]);
});
test('a studio cancellation detaches the state observer and suppresses late starts',async t=>{
 const b=bench(t);b.studioReply();await b.until(60);
 const old=[...b.states][0];assert.equal(typeof old,'function');
 b.player.quiet();assert.equal(b.states.size,0);b.running();old();
 await b.until(800);assert.deepEqual(b.starts,[]);assert.deepEqual(b.results,[]);
});
test('replacement during resume ignores the superseded observer and plays the new line once',async t=>{
 const b=bench(t);b.studioReply();await b.until(60);
 const old=[...b.states][0];
 b.player.speak('Replacement.',1,ok=>b.results.push(ok));await b.until(120);
 old();assert.equal(b.states.size,1);b.running();await b.until(900);
 assert.deepEqual(b.starts,[120]);assert.equal(b.states.size,0);
 assert.equal(b.requests.length,2);b.source.onended();assert.deepEqual(b.results,[true]);
});
test('context ready before decode still waits for valid audio',async t=>{
 const b=bench(t);b.studioReply();b.schedule(()=>b.running(),10);
 await b.until(39);assert.deepEqual(b.starts,[]);
 await b.until(800);assert.deepEqual(b.starts,[40]);assert.equal(b.states.size,0);
});
test('speed watchdog wins over a late context and cleans up the listener',async t=>{
 const b=bench(t);b.voices.push(b.local);
 b.player.speak('Short.',1,ok=>b.results.push(ok),null,true);
 await b.until(449);assert.equal(b.states.size,1);assert.deepEqual(b.results,[]);
 await b.until(450);assert.deepEqual(b.results,[null]);assert.equal(b.states.size,0);
 b.running();await b.until(900);assert.deepEqual(b.starts,[]);
});
