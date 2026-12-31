import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
const model='model_quantized.onnx',chunk=4096,size=chunk*22+57;
const payload=Uint8Array.from({length:size},(_,i)=>i%251);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const pause=()=>new Promise(resolve=>setImmediate(resolve));
function setup(handle,cache=true,audio={}){
 const entries=new Map(),requests=[],started=[],progress=[];
 const storage={
  match:async key=>entries.has(key)?new Response(entries.get(key)):undefined,
  put:async(key,response)=>entries.set(key,new Uint8Array(await response.arrayBuffer())),
  delete:async key=>entries.delete(key)
 };
 const caches={open:async()=>storage,delete:async()=>entries.clear()};
 const window={crypto:webcrypto};
 class Worker{
  postMessage(message){
   if(message.type!=='init')return;
   started.push(new Uint8Array(message.buffers[model]));
   this.onmessage({data:{type:'ready'}});
  }
  terminate(){}
 }
 const fetch=async(url,options)=>{
  requests.push({url,options});
  if(!url.endsWith(model)){
   assert.equal(options.headers,undefined);
   return new Response('other');
  }
  const [,a,b]=/^bytes=(\d+)-(\d+)$/.exec(options.headers.Range);
  const start=Number(a),end=Number(b),data=payload.slice(start,end+1);
  const range='bytes '+start+'-'+end+'/'+size;
  const reply=(body=data,header=range)=>new Response(body,{status:206,headers:header?{'Content-Range':header}:{}});
  return handle({start,end,data,reply,signal:options.signal});
 };
 // A small synthetic pack with its own hashes keeps tests offline and memory-bounded.
 const fixture=source.replace('modelSize=92361116,chunkSize=4*1024*1024','modelSize='+size+',chunkSize='+chunk)
  .replace('const names=Object.keys(files);',"const names=Object.keys(files);for(const k of names)files[k][1]=k==='"+model+"'?'"+hash(payload)+"':'"+hash('other')+"';");
 vm.runInNewContext(fixture,{window,crypto:webcrypto,Blob,Response,AbortController,fetch,Worker,AudioContext:class{},
  ...(cache?{caches}:{}),setTimeout:(fn,ms)=>setTimeout(fn,ms<1000?0:ms),clearTimeout,...audio});
 const voice=window.AureumNeural.create();
 return {voice,requests,entries,started,progress,install:()=>voice.install(n=>progress.push(n)),
  modelRequests:()=>requests.filter(r=>r.url.endsWith(model))};
}
test('Only a complete, recent matching utterance replays without synthesis',async()=>{
 let count=0,ends=0,expire;
 const nodes=[];
 class Worker{
  terminate(){}
  postMessage({type,id}){
   const send=data=>this.onmessage({data:{id,...data}});
   if(type==='init')send({type:'ready'});
   if(type!=='say')return;
   count++;
   for(let i=0;i<2;i++)send({type:'pcm',samples:new Float32Array(10)});
   send({type:'done'});
  }
 }
 class AudioContext{
  state='running';currentTime=0;
  createBuffer(){return {duration:1,copyToChannel(){}};}
  createBufferSource(){return {connect(){},disconnect(){},stop(){},start(at){nodes.push({at,node:this});}};}
  async close(){}
 }
 const h=setup(({reply})=>reply(),true,{Worker,AudioContext,setTimeout(fn,ms){if(ms===60000)expire=fn;}});
 await h.install();
 async function speak(expected,text='Can you hear me?',voice='bm_george',speed=1,interrupt=false){
  nodes.length=0;
  const before=ends;
  let starts=0;
  await h.voice.say(text,voice,speed,()=>ends++,()=>assert.fail(),()=>starts++);
  assert.equal(starts,1);
  assert.equal(count,expected);
  assert.equal(nodes.length,2);
  assert.ok(nodes[1].at>nodes[0].at+1);
  nodes[0].node.onended();
  assert.equal(ends,before);
  if(interrupt)h.voice.stop();else nodes[1].node.onended();
  assert.equal(ends,before+Number(!interrupt));
 }
 await speak(1,undefined,undefined,1,true);
 await speak(2);
 await speak(2);
 expire();
 await speak(3);
 await speak(4,undefined,'am_michael');
 await speak(5,undefined,'am_michael',1.1);
 await speak(6,'Another question','am_michael',1.1);
 h.voice.dispose();
 await h.install();
 await speak(7,'Another question','am_michael',1.1);
 h.voice.forget();
 for(let i=0;i<4;i++)await speak(8+i,'Sentence '+i);
 for(let i=0;i<4;i++)await speak(11,'Sentence '+i);
 await speak(12,'Sentence 4');
 await speak(12,'Sentence 2');
 await speak(13,'Sentence 0');
 h.voice.forget();
 await speak(14,'Sentence 0');
 h.voice.dispose();
});
test('Long neural replies continue past the worker limit without dropping or duplicating speech',async()=>{
 const calls=[],nodes=[];
 let worker,starts=0,ends=0,clock=0;
 class Worker{
  constructor(){worker=this;}
  terminate(){}
  postMessage(job){
   if(job.type==='init')this.onmessage({data:{type:'ready'}});
   if(job.type==='say')calls.push(job);
  }
  deliver(job){
   const {id,parts}=job;
   for(const part of parts.slice(0,8))this.onmessage({data:{id,type:'pcm',samples:[part]}});
   this.onmessage({data:{id,type:'done'}});
  }
 }
 class AudioContext{
  state='running';get currentTime(){return clock;}
  createBuffer(){return {duration:1,copyToChannel([part]){this.part=part;}};}
  createBufferSource(){return {connect(){},disconnect(){},stop(){},start(at){this.at=at;nodes.push(this);}};}
  async close(){}
 }
 const h=setup(({reply})=>reply(),true,{Worker,AudioContext});
 await h.install();
 const lines=Array.from({length:18},(_,i)=>'Chart '+i+' reviewed against the original setup.');
 const speak=()=>h.voice.say(lines.join(' '),'bm_george',1,()=>ends++,()=>assert.fail(),()=>starts++);
 await speak();
 worker.deliver(calls[0]);
 worker.deliver(calls[0]);
 assert.equal(nodes.length,8);
 const end=nodes.at(-1).at+1;
 clock=end+.4;
 assert.equal(h.voice.waitingForAudio(),false);
 nodes.forEach(n=>n.onended());
 clock=end+.25;
 assert.equal(h.voice.waitingForAudio(),false);
 clock=end+.27;
 assert.equal(h.voice.waitingForAudio(),true);
 h.voice.stop();
 assert.equal(h.voice.waitingForAudio(),false);
 worker.deliver(calls[1]);
 assert.equal(nodes.length,8);
 assert.equal(ends,0);
 nodes.length=0;calls.length=0;
 await speak();
 for(let i=0;i<3;i++)worker.deliver(calls[i]);
 assert.deepEqual(calls.map(c=>c.parts.length),[8,8,2]);
 assert.deepEqual(nodes.map(n=>n.buffer.part),lines);
 assert.ok(nodes.every((n,i)=>!i||n.at>nodes[i-1].at+1));
 assert.equal(ends,0);
 nodes.forEach(n=>n.onended());
 assert.equal(ends,1);
 assert.equal(starts,2);
 nodes.length=0;
 await speak();
 assert.equal(calls.length,3);
 assert.deepEqual(nodes.map(n=>n.buffer.part),lines);
 nodes.forEach(n=>n.onended());
 assert.equal(ends,2);
 h.voice.dispose();
});
test('Short sentences share synthesis after the first phrase without losing punctuation or decimal levels',()=>{
 const window={};
 vm.runInNewContext(source.replace('const styles=', 'window.phrases=phrases;const styles='),{window});
 const lines=['Hi.','Gold rose.','At 3.25?','Yes!','Check again.','Next.','The next observation belongs to the second chart.'];
 const result=Array.from(window.phrases(lines.join(' ')));
 assert.deepEqual(result,['Hi.','Gold rose. At 3.25? Yes! Check again.','Next.',lines.at(-1)]);
 assert.equal(result.join(' '),lines.join(' '));
 assert.deepEqual(Array.from(window.phrases('One. Two. Three. Four. Five. Six. Seven. Eight. Nine.')),
  ['One.','Two. Three. Four. Five.','Six. Seven. Eight. Nine.']);
});
test('Production ranges cover the entire pinned model without gaps',()=>{
 const window={};
 vm.runInNewContext(source.replace('const styles=', 'window.parts=ranges;const styles='),{window});
 assert.equal(window.parts.length,23);
 let offset=0;
 for(const part of window.parts){
  assert.equal(part.start,offset);
  assert.equal(part.end,Math.min(offset+4*1024*1024,92361116)-1);
  offset=part.end+1;
 }
 assert.equal(offset,92361116);
});
test('Opt-in, private requests, three concurrent ranges, isolated retry and verified cache reuse',async()=>{
 let active=0,peak=0,failed=false;
 const p=setup(async({start,reply,data})=>{
  active++;peak=Math.max(peak,active);
  await pause();active--;
  if(start===chunk&&!failed){failed=true;return reply(data.slice(1));}
  return reply(data,start===0?null:undefined);
 });
 assert.equal(p.requests.length,0);
 await p.install();
 assert.equal(peak,3);
 assert.equal(p.modelRequests().length,24);
 assert.equal(p.modelRequests().filter(x=>x.options.headers.Range==='bytes=4096-8191').length,2);
 for(const {options} of p.requests){
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.equal(options.cache,'no-store');
 }
 assert.ok(p.progress.slice(1,-1).every((n,i)=>n>=p.progress[i]));
 assert.equal(p.progress.at(-2),size+9*5);
 assert.deepEqual(p.started,[payload]);
 assert.equal(await p.voice.saved(),true);
 assert.equal([...p.entries.keys()].some(k=>k.includes('aureum-part')),false);
 p.voice.dispose();
 const initial=p.requests.length;
 await p.install();
 assert.equal(p.requests.length,initial);
 assert.deepEqual(p.started,[payload,payload]);
});
test('A 200 response is consumed once even without Cache Storage',async()=>{
 const p=setup(()=>new Response(payload),false);
 await p.install();
 assert.equal(p.modelRequests().length,1);
 assert.deepEqual(p.started,[payload]);
 assert.equal(p.voice.cached(),false);
});
test('Cancellation preserves finished chunks, aborts in-flight ranges and resumes only missing parts',async()=>{
 let block=true,notify;
 const started=new Promise(resolve=>{notify=resolve;});
 const p=setup(({start,signal,reply})=>{
  if(!start||!block)return reply();
  if(start===chunk*3)notify();
  return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
 });
 const pending=p.install();
 await Promise.race([started,pending]);
 p.voice.dispose();
 await assert.rejects(pending);
 assert.equal(p.started.length,0);
 assert.ok(p.modelRequests().every(r=>r.options.signal.aborted));
 assert.equal(await p.voice.saved(),false);
 block=false;
 await p.install();
 assert.equal(p.modelRequests().filter(r=>r.options.headers.Range==='bytes=0-4095').length,1);
 assert.deepEqual(p.started,[payload]);
 await p.voice.remove();
 assert.equal(p.entries.size,0);
});
test('Corrupt bytes never reach the worker and invalid checkpoints are purged before a clean retry',async()=>{
 let corrupt=true;
 const p=setup(({start,reply,data})=>{
  if(start===0&&corrupt)data[0]^=1;
  return reply();
 });
 await assert.rejects(p.install(),/Verification failed/);
 assert.equal(p.started.length,0);
 assert.equal([...p.entries.keys()].some(k=>k.includes(model)),false);
 corrupt=false;
 await p.install();
 assert.deepEqual(p.started,[payload]);
});
test('Malformed ranges exhaust a bounded retry budget and wrong-sized full files are rejected',async()=>{
 const p=setup(({reply,data})=>reply(data,'bytes 1-4096/'+size));
 await assert.rejects(p.install(),/Invalid model range/);
 assert.equal(p.modelRequests().length,3);
 assert.equal(p.started.length,0);
 for(const sizeDelta of [-1,1]){
  const bad=setup(()=>new Response(new Uint8Array(size+sizeDelta)));
  await assert.rejects(bad.install(),/model (download|size)/);
  assert.equal(bad.started.length,0);
 }
});
test('Offline import verifies every part before caching or starting a worker',async()=>{
 const f=setup(()=>assert.fail('offline import attempted a network request'));
 const parts=Array.from({length:10},(_,i)=>i===6?payload:Buffer.from('other'));
 const header=Buffer.alloc(48);header.write('SATURN01');
 parts.forEach((p,i)=>header.writeUInt32BE(p.length,8+4*i));
 const file=new Blob([header,...parts]);
 const wrong=new Blob([file.slice(0,-1),'x']);
 for(const invalid of [wrong,new Blob([file,'x']),file.slice(1),file.slice(0,-1)]){
  await assert.rejects(f.voice.install(()=>{},invalid));
  assert.equal(f.entries.size,0);
  assert.equal(f.started.length,0);
 }
 await f.voice.install(()=>{},file);
 assert.equal(f.entries.size,10);
 assert.equal(f.voice.ready(),true);
 f.voice.dispose();
 await f.install();
 assert.equal(f.requests.length,0);
});
test('Neural playback trims quiet edges but keeps soft consonants, internal rests and uncertain audio',()=>{
 const window={};
 vm.runInNewContext(source.replace('const styles=', 'window.edges=speechEdges;const styles='),{window});
 const samples=new Float32Array(24000);
 assert.equal(window.edges(samples),samples);
 samples[6000]=.00055;samples[17000]=-.0006;
 samples.fill(.2,7000,9000);samples.fill(-.3,15000,16000);
 assert.deepEqual(window.edges(samples),samples.subarray(6000-1320,17001+2280));
 const short=new Float32Array(4000);short.fill(.1,1800,2300);
 assert.equal(window.edges(short),short);
 const quiet=new Float32Array(30000);quiet.fill(.0001);quiet.fill(.1,18000,22000);
 assert.equal(window.edges(quiet),quiet);
});
test('Question and continuation pauses follow trimmed speech on first play and replay',async t=>{
 const times=[],sizes=[];
 let generations=0;
 class Worker{
  terminate(){}
  postMessage(job){
   if(job.type==='init')this.onmessage({data:{type:'ready'}});
   if(job.type!=='say')return;
   generations++;
   const samples=new Float32Array(24000);samples.fill(.2,6000,18000);
   for(const part of job.parts)this.onmessage({data:{id:job.id,type:'pcm',samples}});
   this.onmessage({data:{id:job.id,type:'done'}});
  }
 }
 class AudioContext{
  state='running';currentTime=0;
  createBuffer(c,n,hz){sizes.push(n);return {duration:n/hz,copyToChannel(s){assert.equal(s.length,n);}};}
  createBufferSource(){return {connect(){},disconnect(){},stop(){},start(at){times.push({at,node:this});}};}
  async close(){}
 }
 const h=setup(({reply})=>reply(),true,{Worker,AudioContext});
 t.after(()=>h.voice.dispose());
 await h.install();
 const text='Which chart? '+'Review the candles and compare the levels before proceeding '.repeat(4)+'carefully. Done.';
 let ends=0;
 for(let i=0;i<2;i++){
  await h.voice.say(text,'bm_george',1,()=>ends++,()=>assert.fail());
  assert.deepEqual(times.map(x=>Math.round(x.at*1000)),[20,810,1475,2220]);
  for(const {node} of times)node.onended();
  times.length=0;
 }
 assert.equal(ends,2);assert.equal(generations,1);
 assert.deepEqual(sizes,[15600,15600,15600,15600]);
});
