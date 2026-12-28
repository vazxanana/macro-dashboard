import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
const window={};
runInNewContext(source.replace('const styles=','window.phrases=phrases;const styles='),{window});
test('First neural chunk ends at a clause and preserves grouped decimal prices',()=>{
 const first='The previous high on this chart was near 27,375.50,';
 const rest='and the latest candle finished below that level before the next hourly candle began.';
 const parts=Array.from(window.phrases(first+' '+rest));
 assert.deepEqual(parts,[first,rest]);
 assert.deepEqual(Array.from(window.phrases('A short reply, with a pause.')),['A short reply, with a pause.']);
});
async function neuralFixture(suspended=false,clips={}){
 const calls=[],nodes=[];
 let worker,now=1000,ends=0;
 class Worker{
  constructor(){worker=this;}
  terminate(){}
  postMessage(job){
   if(job.type==='init')this.onmessage({data:{type:'ready',greetings:clips.bank}});
   if(job.type==='say')calls.push(job);
  }
  deliver({id,parts}){
   for(const part of parts)this.onmessage({data:{id,type:'pcm',samples:[part]}});
   this.onmessage({data:{id,type:'done'}});
  }
 }
 class AudioContext{
  decodeAudioData=clips.decode;
  state=suspended?'suspended':'running';currentTime=0;
  async resume(){this.state='running';}
  createBuffer(){return {duration:1,copyToChannel([part]){this.part=part;}};}
  createBufferSource(){return {connect(){},disconnect(){},stop(){this.stopped=true;},start(at){this.at=at;nodes.push(this);}};}
  async close(){}
 }
 const window={crypto:{subtle:{}}};
 runInNewContext(source.replace('await fetchPack(task.signal,progress)','({buffers:{}})'),
  {window,Worker,AudioContext,AbortController,atob,Date:{now:()=>now},setTimeout(){},clearTimeout(){}});
 const voice=window.AureumNeural.create();
 await voice.install(()=>{});
 return {voice,calls,nodes,worker:()=>worker,ends:()=>ends,advance:ms=>now+=ms,
  say:(text,speed=1,started)=>voice.say(text,'bm_george',speed,()=>ends++,()=>assert.fail(),started),
  deliver:job=>worker.deliver(job||calls.at(-1)),finish(){for(const node of nodes.splice(0))node.onended?.();}};
}
test('A shared opening plays before new prices are synthesized with the original pauses and expiry',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const intro='I checked your chart. ';
 await h.say(intro+'The lower level is 2500.');
 h.deliver();h.finish();h.advance(45000);
 await h.say(intro+'The lower level is 2510.');
 assert.deepEqual(h.nodes.map(n=>n.buffer.part),[intro.trim()]);
 assert.deepEqual([...h.calls.at(-1).parts],['The lower level is 2510.']);
 h.deliver();
 assert.equal(h.nodes[1].buffer.part,'The lower level is 2510.');
 assert.ok(Math.abs(h.nodes[1].at-h.nodes[0].at-1.095)<1e-6);
 h.finish();assert.equal(h.ends(),2);
 h.advance(15001);
 await h.say(intro+'The lower level is 2510.');
 assert.equal(h.nodes.length,0);
 assert.equal(h.calls.at(-1).parts.length,2);
});
test('A cancelled replay cannot queue more audio or consume a later reply',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const line='I checked your chart. Here is the first level.';
 await h.say(line);h.deliver();h.finish();
 for(const text of [line,line+' Another level.','I checked your chart. The level moved.']){
  await h.say(text,1,()=>h.voice.stop());
  assert.equal(h.nodes.length,1);
  assert.ok(h.nodes[0].stopped);
  h.finish();
 }
 assert.equal(h.ends(),1);
 assert.equal(h.calls.length,1);
 await h.say(line,1.1);assert.equal(h.nodes.length,0);
 h.voice.stop();h.voice.forget();
 await h.say(line+' A new price.');
 assert.equal(h.nodes.length,0);
 assert.equal(h.calls.length,3);
});
test('An incomplete reply cannot finish successfully or poison replay after restarting the voice',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const line='Here is your chart. Check the upper level.';
 let errors=0;
 await h.voice.say(line,'bm_george',1,()=>assert.fail(),()=>errors++);
 const stale=h.worker();
 h.deliver({...h.calls[0],parts:h.calls[0].parts.slice(0,1)});
 assert.equal(errors,1);
 assert.equal(h.voice.ready(),false);
 assert.equal(h.nodes[0].stopped,true);
 h.finish();
 await h.voice.install(()=>{});
 await h.say(line);
 assert.equal(h.calls.length,2);
 stale.onerror();
 stale.deliver(h.calls[1]);
 assert.equal(h.nodes.length,0);
 assert.equal(h.voice.ready(),true);
 h.deliver();
 assert.equal(h.nodes.length,2);
 h.finish();assert.equal(h.ends(),1);
});
import {createRequire} from 'node:module';
const {deviceOutput}=createRequire(import.meta.url)('../assets/companion-live.js');
function adaptiveFixture(t){
 t.mock.timers.enable({apis:['setTimeout']});
 const f={selected:'bm_george',voices:[],heard:[],switches:0,stops:0};
 const primary={natural:{state:()=>({selected:f.selected})},quiet(){f.stops++;f.done(false);},
  aloud(text,done,start){f.start=start;f.done=done;return true;}};
 const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  speechSynthesis:{getVoices:()=>f.voices,speak(u){f.heard.push(u.text);u.onstart();u.onend();},cancel(){}}};
 f.output=deviceOutput(host,()=>true);
 f.say=text=>f.output.say(primary,text,1,()=>{},()=>{},true,()=>f.switches++);
 f.local={voiceURI:'eng',lang:'en-GB',localService:true};
 return f;
}
test('The local voice list can arrive while a neural reply is waiting',t=>{
 const f=adaptiveFixture(t);
 f.say('Delayed list');
 t.mock.timers.tick(1500);
 f.voices=[f.local];t.mock.timers.tick(500);
 assert.deepEqual(f.heard,['Delayed list']);
 f.say('No local voice');
 f.voices=[{...f.local,localService:false}];t.mock.timers.tick(2500);
 assert.equal(f.stops,1);
 f.output.reset();
});
test('Two confirmed slow starts shorten subsequent waits until neural audio recovers',t=>{
 const f=adaptiveFixture(t);f.voices=[f.local];
 for(const text of ['First','Second']){
  f.say(text);t.mock.timers.tick(1999);assert.notEqual(f.heard.at(-1),text);t.mock.timers.tick(1);
 }
 f.say('Faster');t.mock.timers.tick(449);assert.equal(f.stops,2);
 t.mock.timers.tick(1);assert.equal(f.stops,3);
 f.say('Recovered');f.start();f.done(true);
 f.say('Full wait');t.mock.timers.tick(450);assert.equal(f.stops,3);
 t.mock.timers.tick(1550);
 assert.deepEqual(f.heard,['First','Second','Faster','Full wait']);
});
test('An early neural failure switches the remainder only once and does not teach a slow start',t=>{
 const f=adaptiveFixture(t);f.voices=[f.local];
 for(const text of ['One','Two']){f.say(text);f.done(false);}
 assert.equal(f.switches,2);
 f.say('Normal');t.mock.timers.tick(500);assert.equal(f.stops,0);
 f.output.reset();
});
test('The next queued sentence can be ready or still generating at handoff without restarting synthesis',async t=>{
 for(const early of [true,false]){
  const h=await neuralFixture();t.after(()=>h.voice.dispose());
  const a='I checked your chart.',b='The next level is 2500.';
  let second;
  await h.voice.say(a,'bm_george',1,()=>{second=h.say(b);},()=>assert.fail(),null,b);
  h.deliver();
  assert.equal(h.calls.length,2);
  assert.deepEqual([...h.calls[1].parts],[b]);
  if(early)h.deliver();
  assert.deepEqual(h.nodes.map(n=>n.buffer.part),[a]);
  h.finish();await second;
  if(!early)h.deliver();
  assert.deepEqual(h.nodes.map(n=>n.buffer.part),[b]);
  assert.equal(h.calls.length,2);
  h.finish();assert.equal(h.ends(),1);
 }
});
test('A prepared sentence cannot be played after interruption, forgetting, or a different answer',async t=>{
 for(const action of ['stop','forget','replace']){
  const h=await neuralFixture();t.after(()=>h.voice.dispose());
  const b='The next level is 2500.';
  await h.voice.say('I checked your chart.','bm_george',1,()=>{},()=>assert.fail(),null,b);
  h.deliver();
  const old=h.calls[1];
  if(action!=='replace')h.voice[action]();
  h.finish();
  await h.say(action==='replace'?'Different reply.':b);
  h.deliver(old);
  assert.equal(h.nodes.length,0);
  assert.equal(h.calls.length,3);
  h.deliver();h.finish();
  assert.equal(h.ends(),1);
 }
});
test('Clearing voice history during an audio context resume prevents later replay',async t=>{
 const h=await neuralFixture(true);t.after(()=>h.voice.dispose());
 const text='The last level is 2500.';
 const pending=h.say(text);
 h.voice.forget();
 await pending;
 h.deliver();h.finish();
 await h.say(text);
 assert.equal(h.calls.length,2);
 assert.equal(h.nodes.length,0);
});
import {talk35} from './helpers/talk.mjs';
const {hearer}=createRequire(import.meta.url)('../assets/companion-live.js');
test('A loud opening followed by a soft price stays in one recording at unchanged gain',async t=>{
 const p=await talk35();t.after(()=>p.live.dispose());
 p.scheduled.get(260)?.();
 for(let i=0;i<30;i++)p.feed(.0005,16);
 for(let i=0;i<14;i++)p.feed(.035,1150);
 for(let i=0;i<38;i++)p.feed(i%2?.006:.008,i%2?197:262);
 assert.equal(p.requests.length,0);
 for(let i=0;i<23;i++)p.feed(.0005,16);
 assert.equal(p.requests.length,1);
 const bytes=Buffer.from(p.requests[0].audio,'base64');
 const pcm=new Int16Array(bytes.buffer,bytes.byteOffset+44,(bytes.length-44)/2);
 assert.equal(pcm.filter(x=>x===197||x===262).length,38*340);
 assert.equal(Math.max(...pcm),1150);
 p.requests[0].finish('Set up gold one hour with EMA twenty and level 2501.5');
 await p.flush();
 await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2501.5']);
});
test('A steady fan starting during a pause preserves elapsed silence and cannot teach a longer pause',()=>{
 for(const [setting,length] of [[false,23],['quick',15],['adaptive',23],[true,50]]){
  const ear=hearer(setting);
  for(let i=0;i<30;i++)ear.push(.001);
  for(let i=0;i<30;i++)ear.push(i%2?.006:.008);
  for(let i=1;i<=length;i++)assert.equal(ear.push(i<=5?.001:.006),i===length?'end':null);
  assert.equal(ear.tail(),length);
  assert.equal(ear.voiced(),600);
  assert.deepEqual(ear.gaps(),[]);
 }
});
test('A strong onset never promotes steady hum, a noisy background or playback to soft speech',()=>{
 for(const [noise,over,fan] of [[.001,false,true],[.004,false,false],[.001,true,false]]){
  const ear=hearer();
  for(let i=0;i<30;i++)ear.push(noise);
  for(let i=0;i<15;i++)ear.push(.08,over);
  for(let i=0;i<23;i++)assert.equal(ear.push(fan||i%2?.006:.008),i===22?'end':null);
  assert.equal(ear.voiced(),300);
 }
});
function shortWord(p,{manual=false,steady=false}={}){
 p.scheduled.get(260)?.();
 for(let i=0;i<30;i++)p.feed(.001,33);
 for(let i=0;i<8;i++){
  const x=steady?700:[540,810,1090,970,720,810,690,520][i];
  p.feed(x/32768,x);
 }
 if(manual)p.elements.find(e=>e.dataset.action==='send').onclick();
 else for(let i=0;i<30;i++)p.feed(.001,33);
}
test('A 160 ms period answer works with automatic and manual phrase completion',async t=>{
 for(const manual of [false,true]){
  const p=await talk35(false,{frameSize:320});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with EMA 20 and ATR');
  shortWord(p,{manual});
  assert.equal(p.requests.length,2);
  p.requests.at(-1).finish('Five.');await p.flush();
  assert.deepEqual(p.asked,[]);
  await p.voice('Preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 5']);
 }
});
test('Short noise stays local and a short transcript cannot issue commands or choose among studies',async t=>{
 const p=await talk35(false,{frameSize:320});t.after(()=>p.live.dispose());
 shortWord(p);assert.equal(p.requests.length,0);
 await p.voice('Set up gold one hour with EMA and ATR');
 shortWord(p);assert.equal(p.requests.length,1);
 await p.voice('EMA twenty');
 shortWord(p,{steady:true});assert.equal(p.requests.length,2);
 shortWord(p);assert.equal(p.requests.length,3);
 p.requests.at(-1).finish('Five then approve drawing');await p.flush();
 assert.match(p.spoken.join(' '),/missed.*period/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('Ten');await p.voice('Preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then add atr 10']);
});
test('A short answer cannot follow a panel switch during transcription',async t=>{
 const state={ready:true,market:'gold',frame:'1h',activeChart:1,layout:2};
 const p=await talk35(false,{frameSize:320,chartState:()=>state});t.after(()=>p.live.dispose());
 await p.voice('Set up this chart with ATR');
 shortWord(p);
 state.activeChart=2;
 p.requests.at(-1).finish('Five');await p.flush();
 assert.match(p.spoken.join(' '),/context changed/i);
 assert.deepEqual(p.asked,[]);
});
test('A failed or partial short transcript cannot leave a period question armed',async t=>{
 for(const [text,status] of [['five [inaudible]',200],[null,200],['',500]]){
  const p=await talk35(false,{frameSize:320});t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with ATR');
  shortWord(p);
  p.requests.at(-1).finish(text,status);await p.flush();
  assert.doesNotMatch(await p.voice('Ten'),/draft started/i);
  assert.ok(!p.asked.some(q=>q.startsWith('preview chart setup')));
 }
});
for(const replay of [false,true])test('Long queued speech starts early following '+(replay?'replayed':'new')+' audio',async t=>{
 for(const early of [false,true]){
  const h=await neuralFixture();t.after(()=>h.voice.dispose());
  const a='I checked your chart.';
  const b='The previous high on this chart was near 27,375.50, and the latest candle finished below that level before the next hourly candle began with a much smaller range than the last one.';
  const parts=Array.from(window.phrases(b));
  assert.ok(parts.length>1);
  let second;
  if(replay){await h.say(a);h.deliver();h.finish();}
  await h.voice.say(a,'bm_george',1,()=>{second=h.say(b);},()=>assert.fail(),null,b);
  if(!replay)h.deliver();
  assert.equal(h.calls.length,2);
  assert.deepEqual([...h.calls[1].parts],[parts[0]]);
  if(early)h.deliver();
  assert.deepEqual(h.nodes.map(n=>n.buffer.part),[a]);
  h.finish();await second;
  if(!early)h.deliver();
  assert.deepEqual([...h.calls[2].parts],parts.slice(1));
  h.deliver();
  assert.deepEqual(h.nodes.map(n=>n.buffer.part),parts);
  h.finish();assert.equal(h.ends(),replay?2:1);
 }
});
test('Interruption after prepared audio prevents late completion from starting the remaining phrases',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const b='The chart is open. Your new level is visible.';
 await h.voice.say('Done.','bm_george',1,()=>h.say(b),()=>assert.fail(),null,b);
 h.deliver();
 const {id,parts}=h.calls[1];
 h.worker().onmessage({data:{type:'pcm',id,samples:[parts[0]]}});
 h.finish();
 assert.equal(h.nodes[0].buffer.part,parts[0]);
 h.voice.stop();
 h.worker().onmessage({data:{type:'done',id}});
 assert.equal(h.nodes[0].stopped,true);
 assert.equal(h.calls.length,2);
 assert.equal(h.ends(),0);
});
test('Replayed audio keeps a reusable opening available without speculative synthesis',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const a='Chart ready. The high changed.',b='Chart ready. The range changed.';
 await h.say(a);h.deliver();h.finish();
 await h.voice.say(a,'bm_george',1,()=>h.say(b),()=>assert.fail(),null,b);
 assert.equal(h.calls.length,1);
 h.finish();assert.equal(h.nodes[0].buffer.part,'Chart ready.');
 assert.deepEqual([...h.calls[1].parts],['The range changed.']);
});
test('A previous closing question can open a reply and play without a worker round trip',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const question='What would you like to see?';
 await h.say('Chart ready. '+question);h.deliver();h.finish();
 let starts=0;
 await h.say(question,1,()=>starts++);
 assert.equal(starts,1);assert.equal(h.calls.length,1);
 assert.deepEqual(h.nodes.map(n=>n.buffer.part),[question]);h.finish();
 await h.say(question+' Here is the new chart.');
 assert.deepEqual(h.nodes.map(n=>n.buffer.part),[question]);
 assert.deepEqual([...h.calls.at(-1).parts],['Here is the new chart.']);
 h.deliver();assert.ok(Math.abs(h.nodes[1].at-h.nodes[0].at-1.14)<1e-6);
 h.finish();assert.equal(h.ends(),3);
});
test('Interleaving cached and fresh phrases never repeats old prices or changes order',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const middle='This is the daily chart with its previous levels marked.';
 const last='What would you like to check next?';
 await h.say('Gold 2500. '+middle);h.deliver();h.finish();
 await h.say(last);h.deliver();h.finish();
 await h.say('Gold 2510. '+middle+' The new level is 2520. '+last);
 assert.deepEqual([...h.calls.at(-1).parts],['Gold 2510.']);
 h.deliver();assert.deepEqual([...h.calls.at(-1).parts],['The new level is 2520.']);
 h.deliver();
 assert.deepEqual(h.nodes.map(n=>n.buffer.part),['Gold 2510.',middle,'The new level is 2520.',last]);
 h.finish();assert.equal(h.ends(),3);
});
test('A pending ending is rechecked after cancellation, expiry, clock rollback or forgetting',async t=>{
 for(const scenario of ['stop','expire','rollback','forget']){
  const h=await neuralFixture();t.after(()=>h.voice.dispose());
  await h.say('Next step?');h.deliver();h.finish();
  await h.say('New level. Next step?');
  assert.deepEqual([...h.calls.at(-1).parts],['New level.']);
  if(scenario==='stop')h.voice.stop();
  else if(scenario==='forget')h.voice.forget();
  else h.advance(scenario==='expire'?60000:-1);
  h.deliver();
  if(scenario==='stop'){assert.equal(h.nodes.length,0);assert.equal(h.calls.length,2);continue;}
  assert.deepEqual([...h.calls.at(-1).parts],['Next step?']);
  assert.deepEqual(h.nodes.map(n=>n.buffer.part),['New level.']);
 }
});
test('Cached closings are isolated by voice and pace and do not trigger speculative rendering',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 const end='Anything else?';
 await h.say('Okay. '+end);h.deliver();h.finish();
 await h.voice.say('Done.','bm_george',1,()=>h.say(end),()=>assert.fail(),null,end);
 h.deliver();assert.equal(h.calls.length,2);h.finish();
 assert.equal(h.nodes[0].buffer.part,end);h.finish();
 await h.say(end,1.1);assert.equal(h.calls.length,3);h.voice.stop();
 await h.voice.say(end,'af_heart',1,()=>{},()=>assert.fail());
 assert.equal(h.calls.length,4);assert.equal(h.nodes.length,0);
});
function greetingFixture(decode=async bytes=>({numberOfChannels:1,duration:1,part:new Uint8Array(bytes)[0]})){
 const bank={bm_george:Array.from({length:9},(_,i)=>Buffer.alloc(120,i).toString('base64'))};
 return neuralFixture(false,{bank,decode});
}
test('A fresh greeting uses the installed voice without generating the next fixed question',async t=>{
 const h=await greetingFixture();t.after(()=>h.voice.dispose());
 let starts=0,next;
 await h.voice.say('Good morning.','bm_george',1,()=>{next=h.say('What’s on your mind?');},()=>assert.fail(),()=>starts++,'What’s on your mind?');
 assert.equal(starts,1);assert.equal(h.nodes[0].buffer.part,0);h.finish();
 await next;
 assert.equal(h.nodes[0].buffer.part,1);h.finish();
 assert.equal(h.calls.length,0);assert.equal(h.ends(),1);
 await h.say('Hey. I’m listening.');
 assert.deepEqual(h.nodes.map(n=>n.buffer.part),[5,6]);
 assert.equal(h.calls.length,0);h.finish();
});
test('Greeting shortcuts preserve personal details, custom pace and voice selection',async t=>{
 const h=await greetingFixture();t.after(()=>h.voice.dispose());
 for(const [text,voice,speed] of [['Good morning, Sam.','bm_george',1],['Good morning. Gold is at 2500.','bm_george',1],['Good morning.','bm_george',1.1],['Good morning.','am_michael',1]]){
  await h.voice.say(text,voice,speed,()=>{},()=>assert.fail());
  assert.deepEqual([...h.calls.at(-1).parts],Array.from(window.phrases(text)));
  assert.equal(h.calls.at(-1).voice,voice);assert.equal(h.calls.at(-1).speed,speed);
  h.voice.stop();
 }
 assert.equal(h.nodes.length,0);
});
test('Broken greeting decoding falls back to synthesis before any partial playback',async t=>{
 const h=await greetingFixture(async bytes=>{
  if(new Uint8Array(bytes)[0]===6)throw Error('unsupported');
  return {numberOfChannels:1,duration:1};
 });t.after(()=>h.voice.dispose());
 await h.say('Hey. I’m listening.');
 assert.equal(h.nodes.length,0);
 assert.deepEqual([...h.calls[0].parts],['Hey.','I’m listening.']);
 h.deliver();h.finish();assert.equal(h.ends(),1);
});
test('A new reply invalidates a late greeting decode, even on decoder failure',async t=>{
 for(const fail of [true,false]){
  let finish;
  const h=await greetingFixture(()=>new Promise((resolve,reject)=>{finish=()=>fail?reject(Error()):resolve({numberOfChannels:1,duration:1});}));
  t.after(()=>h.voice.dispose());
  const greeting=h.say('Still up?');
  await h.say('New reply.');finish();await greeting;
  assert.equal(h.calls.length,1);assert.equal(h.nodes.length,0);
  h.deliver();h.finish();assert.equal(h.ends(),1);
 }
});
test('All nine fixed lines are bundled for each voice and use different Opus recordings',()=>{
 const worker=readFileSync(new URL('../assets/companion-neural-worker.js',import.meta.url),'utf8');
 const bank=JSON.parse(worker.split('const greetings=')[1].trim().slice(0,-1));
 assert.deepEqual(Object.keys(bank).sort(),['af_heart','am_michael','bm_george']);
 const clips=Object.values(bank).flat();
 assert.equal(new Set(clips).size,27);
 for(const list of Object.values(bank)){
  assert.equal(list.length,9);
  for(const data of list){
   const bytes=Buffer.from(data,'base64');
   assert.equal(bytes.subarray(0,4).toString(),'OggS');
   assert.ok(bytes.includes('OpusHead')&&data.length<48000);
  }
 }
});
function startupTrial(t){
 t.mock.timers.enable({apis:['setTimeout','Date'],now:100});
 const f={sent:[],spoken:[],started:[],ends:[],voices:[{voiceURI:'local',localService:true,lang:'en-US'}]};
 const primary={natural:{state:()=>({selected:f.selected||'bm_george'}),canStart:text=>f.ready===text},
  aloud(text,end,start){f.sent.push(text);f.end=end;f.start=start;return true;},quiet(){f.end(false);}};
 const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  speechSynthesis:{getVoices:()=>f.voices,speak(u){f.spoken.push(u);},cancel(){}}};
 f.player=deviceOutput(host,()=>true);
 f.say=(text,adaptive=true)=>f.player.say(primary,text,1,ok=>f.ends.push(ok),(...args)=>f.started.push(args),adaptive);
 f.warm=(delay=0)=>{
  for(const wait of [2000,2000,450]){
   f.say('Late');t.mock.timers.tick(wait);
   t.mock.timers.tick(delay);f.spoken.at(-1).onstart();f.spoken.at(-1).onend();
  }
 };
 return f;
}
test('Adaptive startup skips three new synthesis jobs, retains cached speech and probes again',t=>{
 const f=startupTrial(t);f.warm();
 f.ready='Already prepared';
 f.say(f.ready);assert.equal(f.sent.at(-1),f.ready);f.start();f.end(true);
 for(const text of ['New one','New two','New three']){
  f.say(text);const u=f.spoken.at(-1);assert.equal(u.text,text);
  u.onstart();u.onend();assert.deepEqual(f.started.at(-1),['device',false]);
 }
 assert.equal(f.sent.length,4);
 f.say('Probe');assert.equal(f.sent.at(-1),'Probe');f.start();f.end(true);
 f.say('Normal');t.mock.timers.tick(450);assert.equal(f.spoken.length,6);
 f.player.reset();
});
test('Slow local speech never earns a shortcut and the selected voice must still be local',t=>{
 const f=startupTrial(t);f.warm(500);f.say('Check');assert.equal(f.sent.at(-1),'Check');
 f.player.reset();f.warm();f.voices[0].localService=false;
 f.say('Unavailable');assert.equal(f.sent.at(-1),'Unavailable');
 f.voices[0].localService=true;f.selected='af_heart';f.say('New voice');
 assert.equal(f.sent.at(-1),'New voice');f.player.reset();
});
test('An early device failure retries the selected pack once and ignores late events',t=>{
 const f=startupTrial(t);f.warm();f.say('Recover');
 const u=f.spoken.at(-1);
 u.onerror();assert.equal(f.sent.at(-1),'Recover');
 u.onstart();u.onend();assert.equal(f.ends.length,3);
 f.start();f.end(true);assert.equal(f.ends.length,4);
 f.say('Usual mode',false);assert.equal(f.sent.at(-1),'Usual mode');f.player.reset();
});
test('Starting a phrase prevents repeating it on failure and interrupted attempts stay silent',t=>{
 const f=startupTrial(t);f.warm();f.say('First');
 const first=f.spoken.at(-1);first.onstart();first.onerror();assert.equal(f.ends.at(-1),false);
 f.say('Second');const second=f.spoken.at(-1);f.player.quiet();second.onerror();second.onstart();
 assert.equal(f.ends.length,4);assert.equal(f.sent.length,3);
});
test('Instant start detection respects ready clips, expiry, different voices and a queued handoff',async t=>{
 const h=await greetingFixture();t.after(()=>h.voice.dispose());
 const ready=(text,voice='bm_george',rate=1)=>h.voice.canStart(text,voice,rate);
 assert.equal(ready('Good morning.'),true);
 assert.equal(ready('Good morning.','bm_george',1.1),false);
 assert.equal(ready('New reply.'),false);
 await h.voice.say('New reply.','bm_george',1,()=>{},()=>assert.fail(),null,'The next line.');
 h.deliver();assert.equal(ready('The next line.'),true);h.finish();
 assert.equal(ready('New reply.'),true);
 assert.equal(ready('New reply.','am_michael'),false);
 h.advance(60000);assert.equal(ready('New reply.'),false);
});
