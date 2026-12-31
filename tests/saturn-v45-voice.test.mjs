import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
const worker=readFileSync(new URL('../assets/companion-neural-worker.js',import.meta.url),'utf8');
const replyClips=JSON.parse(worker.split('const replyClips=')[1].split(';')[0]);
const first='I marked the chart.',detail='Demand starts at 125.25.';
const prices=JSON.parse(worker.split('const priceClips=')[1].split(';')[0]);
async function fixture(t,decode,priceClips){
 const window={crypto:{subtle:{}}},nodes=[],calls=[],events=[];
 let w,decodes=0;
 class Worker{
  constructor(){w=this;}
  terminate(){}
  postMessage(m){
   if(m.type==='init')this.onmessage({data:{type:'ready',replyClips,priceClips}});
   if(m.type==='say'){events.push('inference');calls.push(m);}
  }
 }
 class AudioContext{
  state='running';currentTime=0;
  async close(){}
  decodeAudioData(bytes){
   decodes++;if(decode)return decode(bytes);
   const pcm=new Float32Array(24000);pcm[4800]=.2;
   return Promise.resolve({sampleRate:24000,duration:1,numberOfChannels:1,bytes,getChannelData:()=>pcm});
  }
  createBuffer(){return {duration:1,copyToChannel(){}};}
  createBufferSource(){return {start(at,offset){nodes.push({at,offset,node:this});},stop(){},connect(){},disconnect(){}};}
 }
 runInNewContext(source.replace('await fetchPack(task.signal,progress)','({buffers:{}})'),
  {window,Worker,AudioContext,atob,AbortController,setTimeout,clearTimeout});
 const v=window.AureumNeural.create();await v.install(()=>{});t.after(()=>v.dispose());
 return {v,nodes,calls,events,decodes:()=>decodes,
  speak:(text,style='bm_george',speed=1)=>v.say(text,style,speed,()=>events.push('end'),()=>assert.fail(),()=>events.push('start')),
  deliver(id){for(const type of ['pcm','done'])w.onmessage({data:{id,type,samples:new Float32Array(2400)}});}};
}
test('All three installed styles can start each public reply without generating it',async t=>{
 const f=await fixture(t),unique=new Set();
 for(const style of ['bm_george','af_heart','am_michael']){
  assert.equal(Object.keys(replyClips[style]).length,18);
  for(const [text,data] of Object.entries(replyClips[style])){
   assert.equal(f.v.canStart(text,style,1),true);await f.speak(text,style);
   assert.equal(Buffer.from(f.nodes.at(-1).node.buffer.bytes).toString('base64'),data);
   unique.add(data);f.v.stop();
  }
 }
 assert.equal(unique.size,54);assert.equal(f.calls.length,0);
});
test('A fixed opening starts before generating the exact price and fires completion only after both parts',async t=>{
 const f=await fixture(t);
 await f.speak(first+' '+detail);
 assert.deepEqual(f.events,['start','inference']);assert.deepEqual([...f.calls[0].parts],[detail]);
 f.deliver(f.calls[0].id);
 assert.ok(Math.abs(f.nodes[0].offset-.145)<1e-6);
 assert.ok(Math.abs(f.nodes[1].at-(.02+.855+.095))<1e-6);
 f.nodes[0].node.onended();assert.deepEqual(f.events,['start','inference']);
 f.nodes[1].node.onended();assert.deepEqual(f.events,['start','inference','end']);
});
test('Fixed pairs avoid inference and reuse decoded public clips across private audio clearing',async t=>{
 const f=await fixture(t);
 for(let i=0;i<2;i++){
  await f.speak('Cancelled the drawing and watch preview. Existing watches are unchanged.');
  f.v.stop();f.v.forget();
 }
 assert.equal(f.decodes(),2);assert.equal(f.nodes.length,4);assert.equal(f.calls.length,0);
});
test('Decode failure, alternate pace and near matches synthesize all original words',async t=>{
 const f=await fixture(t,async()=>{throw Error('codec');});
 for(const [line,rate] of [[first,1],[first,1.1],['I marked the charts.',1]]){
  await f.speak(line+' '+detail,'bm_george',rate);
  assert.deepEqual([...f.calls.at(-1).parts],[line,detail]);
 }
 assert.equal(f.nodes.length,0);assert.equal(f.decodes(),1);
});
test('Interrupted playback discards late generated prices',async t=>{
 const f=await fixture(t);await f.speak(first+' '+detail);f.v.stop();
 f.deliver(f.calls[0].id);assert.equal(f.nodes.length,1);
});
test('Decoded audio is bounded and voice-specific',async t=>{
 const f=await fixture(t);
 await f.speak(first);await f.speak(first,'af_heart');assert.equal(f.decodes(),2);
 for(const line of Object.keys(replyClips.am_michael).slice(0,8))await f.speak(line,'am_michael');
 await f.speak(first);assert.equal(f.decodes(),11);
});
import {createRequire} from 'node:module';
const {deviceOutput}=createRequire(import.meta.url)('../assets/companion-live.js');
test('Speed priority can choose one local voice for the whole sentence when the live price would stall',async t=>{
 const f=await fixture(t),local=[],neural=[];
 const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  speechSynthesis:{getVoices:()=>[{voiceURI:'local',localService:true,lang:'en-US'}],speak:u=>local.push(u),cancel(){}}};
 const player=deviceOutput(host,()=>true);
 const primary={natural:{state:()=>({selected:'bm_george'}),canStart:x=>f.v.canStart(x,'bm_george',1),
  pendingTail:x=>f.v.pendingTail(x,'bm_george',1)},aloud(x,end){neural.push(x);end(true);return true;}};
 const say=(line,mode)=>player.say(primary,line,1,()=>{},()=>{},mode);
 const mixed=first+' '+detail;
 assert.ok(say(mixed,'ready'));assert.equal(local[0].text,mixed);local[0].onstart();local[0].onend();
 say(mixed,false);say(first,'ready');assert.deepEqual(neural,[mixed,first]);
 player.reset();
});
test('Two fixed lines and a generated tail already in memory keep their neural voice',async t=>{
 const f=await fixture(t),needs=text=>f.v.pendingTail(text,'bm_george',1);
 assert.equal(needs(first+' Nothing applied.'),false);
 assert.equal(needs(first+' '+detail),true);
 await f.speak(detail);f.deliver(f.calls[0].id);f.nodes[0].node.onended();
 assert.equal(needs(first+' '+detail),false);
 f.v.forget();assert.equal(needs(first+' '+detail),true);
});
test('Every price style keeps all decimal digits in order, including zeros and a repeated price',async t=>{
 const f=await fixture(t,null,prices);
 const line='Supply 100.05 to 101.08. Demand 0.001 to 0.010.';
 for(const style of Object.keys(prices)){
  const before=f.nodes.length;
  assert.ok(f.v.canStart(line,style,1));await f.speak(line,style);
  const ids=f.nodes.slice(before).map(n=>prices[style].indexOf(Buffer.from(n.node.buffer.bytes).toString('base64')));
  assert.deepEqual(ids,[11,1,0,0,10,0,5,13,1,0,1,10,0,8,12,0,10,0,0,1,13,0,10,0,1,0]);
 }
 assert.equal(f.calls.length,0);
});
test('A mixed confirmation and price requires no model handoff and decodes each repeated digit once',async t=>{
 const f=await fixture(t,null,prices);
 const line=first+' Demand starts at 22.22.';
 assert.equal(f.v.pendingTail(line,'bm_george',1),false);
 await f.speak(line);assert.equal(f.calls.length,0);assert.equal(f.decodes(),4);
 assert.equal(f.nodes.length,7);
 assert.deepEqual(f.events,['start']);
 for(const n of f.nodes)n.node.onended();assert.deepEqual(f.events,['start','end']);
});
test('Break rules keep the side and direction intact, unsupported formats fall back as a whole',async t=>{
 const f=await fixture(t,null,prices);
 for(const line of ['Supply breaks on a close above 123.','Demand breaks on a close below 12.3.'])
  await f.speak(line);
 assert.equal(f.calls.length,0);
 for(const line of ['Demand breaks on a close above 125.','Supply -1 to 3.','Demand 1e-7 to 2.','Supply 2.5 to 3. Alert me.','Demand 1,234 to 2,345.']){
  assert.equal(f.v.canStart(line,'bm_george',1),false);
  await f.speak(line);assert.equal([...f.calls.at(-1).parts].join(' '),line);
 }
 assert.equal(f.v.canStart('Demand 1 to 3.','bm_george',1.1),false);
});
test('A broken digit or cancelled decode cannot play an incomplete price',async t=>{
 const f=await fixture(t,async b=>{
  if(Buffer.from(b).toString('base64')===prices.bm_george[2])throw Error();
  return {duration:1,numberOfChannels:1};
 },prices);
 await f.speak('Supply 12 to 14.');assert.equal(f.nodes.length,0);assert.equal(f.calls.length,1);
 const h=await fixture(t,async()=>({numberOfChannels:1,duration:1}),prices);
 const start=h.speak('Demand 10 to 11.');h.v.stop();await start;
 assert.equal(h.nodes.length,0);assert.equal(h.calls.length,0);
});

test('Single boundary recordings distinguish both sides and preserve zeros in all three styles',async t=>{
 const f=await fixture(t,null,prices);
 for(const style of ['bm_george','am_michael','af_heart']){
  for(const [index,name] of ['Supply low','Supply high','Demand low','Demand high'].entries()){
   const n=f.nodes.length;
   await f.speak(name+' 10.04.',style);
   const parts=f.nodes.slice(n).map(row=>prices[style].indexOf(Buffer.from(row.node.buffer.bytes).toString('base64')));
   assert.deepEqual(parts,[index+18,1,0,10,0,4]);
  }
 }
 assert.equal(f.calls.length,0);
});
