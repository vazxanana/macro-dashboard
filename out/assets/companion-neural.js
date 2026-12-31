// Kokoro 82M, three English styles. Inference runs entirely in the dedicated worker.
(function(){
'use strict';
const files={
 'kokoro.web.js':['https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js','6067712fe4c43cdb36c762f860a5ab8d96ea1d9c8882466438eb9f3d0d20be8f'],
 'ort.mjs':['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.jsep.mjs','1cbcba8f2c769c1eecbab66a1b1e55ef11704515bf4306373e3db3c37cf6dcd8'],
 'ort.wasm':['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.jsep.wasm','b45970d0632383a057c27ca5b660b216f8e00c17cf8db9f6207b5e4abc839368'],
 'config.json':['config.json','df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f'],
 'tokenizer.json':['tokenizer.json','77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34'],
 'tokenizer_config.json':['tokenizer_config.json','be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20'],
 'model_quantized.onnx':['onnx/model_quantized.onnx','fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'],
 'bm_george.bin':['voices/bm_george.bin','c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc'],
 'am_michael.bin':['voices/am_michael.bin','1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1'],
 'af_heart.bin':['voices/af_heart.bin','d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b']
};
const prefix='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/';
const cacheName='aureum-local-voice-v1';
const names=Object.keys(files);
const modelName='model_quantized.onnx',modelSize=92361116,chunkSize=4*1024*1024;
const downloadOptions={credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'};
// Checkpoints are untrusted. Only the full, pinned SHA-256 digest admits a model to the worker.
const ranges=Array.from({length:Math.ceil(modelSize/chunkSize)},(_,i)=>{
 const start=i*chunkSize,end=Math.min(start+chunkSize,modelSize)-1;
 return {start,end,key:prefix+files[modelName][0]+'?aureum-part='+start+'-'+end};
});
async function clearParts(cache){
 if(cache)await Promise.all(ranges.map(({key})=>cache.delete(key).catch(()=>{})));
}
async function readExact(response,output,signal,progress){
 const reader=response.body.getReader();
 let offset=0;
 try{
  while(true){
   signal.throwIfAborted();
   const {done,value}=await reader.read();
   if(done)break;
   if(value.byteLength>output.length-offset)throw Error('Unexpected model size');
   output.set(value,offset);offset+=value.byteLength;
   progress?.(offset);
  }
  if(offset!==output.length)throw Error('Incomplete model download');
 }catch(error){reader.cancel().catch(()=>{});throw error;}
}
function retryDelay(signal,ms){
 signal.throwIfAborted();
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},ms);
  function cancel(){clearTimeout(timer);reject(signal.reason);}
  signal.addEventListener('abort',cancel,{once:true});
 });
}
async function downloadModel(url,cache,signal,report){
 const output=new Uint8Array(modelSize),missing=[];
 let credited=0,whole=null;
 for(const part of ranges){
  signal.throwIfAborted();
  const cached=await cache?.match(part.key).catch(()=>null);
  if(cached){
   try{
    await readExact(cached,output.subarray(part.start,part.end+1),signal);
    credited+=part.end-part.start+1;report(credited);
    continue;
   }catch{signal.throwIfAborted();await cache.delete(part.key).catch(()=>{});}
  }
  missing.push(part);
 }
 async function load({start,end,key}){
  const bytes=output.subarray(start,end+1);
  for(let attempt=0;attempt<3;attempt++){
   signal.throwIfAborted();
   if(whole)return;
   try{
    const response=await fetch(url,{...downloadOptions,signal,headers:{Range:'bytes='+start+'-'+end}});
    if(whole){response.body?.cancel().catch(()=>{});return;}
    if(response.status===200){whole=response;return;}
    const range=response.headers.get('Content-Range');
    // Cross-origin servers can omit Content-Range from exposed headers.
    if(response.status!==206||(range!==null&&range!=='bytes '+start+'-'+end+'/'+modelSize)){
     response.body?.cancel().catch(()=>{});
     throw Error('Invalid model range response');
    }
    await readExact(response,bytes,signal);
    signal.throwIfAborted();
    if(cache)try{await cache.put(key,new Response(bytes));}catch{/* Resume is optional. */}
    signal.throwIfAborted();
    credited+=bytes.length;report(credited);
    return;
   }catch(error){
    signal.throwIfAborted();
    if(whole)return;
    if(attempt===2)throw error;
    await retryDelay(signal,250*(attempt+1));
   }
  }
 }
 // Probe first so a server ignoring Range sends the full file only once.
 if(missing.length)await load(missing.shift());
 async function next(){
  while(!whole&&missing.length)await load(missing.shift());
 }
 await Promise.all([next(),next(),next()]);
 if(whole)await readExact(whole,output,signal,n=>{if(n>credited)report(n);});
 signal.throwIfAborted();
 return output.buffer;
}
const styles=[['bm_george','George','en-GB'],['am_michael','Michael','en-US'],['af_heart','Heart','en-US']];
// Fixed entry order, no paths or executable metadata from the user-supplied file.
// Every entry must match the pinned digest before the worker may receive it.
async function importPack(file,signal,progress){
 const headerSize=8+4*names.length;
 if(file.size<headerSize||file.size>130000000)throw Error('Invalid voice pack size');
 const header=new DataView(await file.slice(0,headerSize).arrayBuffer());
 if(header.getUint32(0)!==0x53415455||header.getUint32(4)!==0x524e3031)throw Error('Unknown voice pack');
 const buffers={};let offset=headerSize;
 for(const [index,key] of names.entries()){
  signal.throwIfAborted();
  const length=header.getUint32(8+4*index);
  if(!length||length>96000000||offset+length>file.size)throw Error('Invalid entry');
  const bytes=await file.slice(offset,offset+length).arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==files[key][1])throw Error('Verification failed for '+key);
  buffers[key]=bytes;offset+=length;progress(offset);
 }
 if(offset!==file.size)throw Error('Unexpected trailing data');
 let cache;
 try{cache=await caches.open(cacheName);}catch{}
 if(cache)for(const [name,[path]] of Object.entries(files)){
  signal.throwIfAborted();
  try{await cache.put(path.startsWith('https:')?path:prefix+path,new Response(buffers[name]));}
  catch{cache=null;break;}
 }
 if(cache)await clearParts(cache);
 return {buffers,cached:!!cache};
}
async function fetchPack(signal,progress,cachedOnly=false){
 const buffers={},queue=names.filter(name=>name!==modelName);let total=0,index=0,cache;
 try{cache=await caches.open(cacheName);}catch{}
 // Start the large local read alongside the runtime, keeping three slots total.
 // Network downloads still reserve all three slots for the model's ranges.
 if(cachedOnly)queue.unshift(modelName);
 async function next(){
  while(index<queue.length){
   signal.throwIfAborted();
   const key=queue[index++],[path,hash]=files[key];
   const url=path.startsWith('https:')?path:prefix+path;
   const saved=await cache?.match(url).catch(()=>null);
   let bytes=saved?await saved.arrayBuffer():null;
   signal.throwIfAborted();
   if(cachedOnly&&!bytes)throw Error('Incomplete cached voice pack');
   if(!bytes&&key===modelName){
    if(total+modelSize>130000000)throw Error('Unexpected pack size');
    bytes=await downloadModel(url,cache,signal,n=>progress(total+n));
    total+=bytes.byteLength;
   }else if(!bytes){
    const r=await fetch(url,{...downloadOptions,signal});
    if(!r.ok)throw Error('Download failed for '+key);
    const stream=r.body.getReader(),chunks=[];let size=0;
    while(true){
     const {value,done}=await stream.read();if(done)break;
     size+=value.length;total+=value.length;
     if(size>96000000||total>130000000)throw Error('Unexpected pack size');
     chunks.push(value);progress(total);
    }
    bytes=await new Blob(chunks).arrayBuffer();
   }else{total+=bytes.byteLength;progress(total);}
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(hash!==digest){
    await cache?.delete(url).catch(()=>{});
    if(key===modelName)await clearParts(cache);
    throw Error('Verification failed for '+key);
   }
   signal.throwIfAborted();
   if(!saved&&cache)try{await cache.put(url,new Response(bytes));}catch{cache=null;}
   if(!saved&&cache&&key===modelName)await clearParts(cache);
   buffers[key]=bytes;
  }
 }
 await Promise.all([next(),next(),next()]);
 // The model uses all three network slots, after the smaller resources have finished.
 if(!cachedOnly){queue.push(modelName);await next();}
 return {buffers,cached:!!cache};
}
// Spell chart initials only in spoken prose, before measuring worker phrase lengths.
function chartPronunciation(text){
 return text.replace(/\x60[^\x60\n]*\x60|https?:\/\/\S+|(EMA|RSI|SMA|MACD|ADX|OBV|WMA|HMA)(?![\p{L}\p{M}\p{N}_$@/\\-]|\.[\p{L}\p{N}_])/giu,
  (token,initials,index)=>initials&&!/[\p{L}\p{M}\p{N}_$@#./\\-]$/u.test(text.slice(Math.max(0,index-2),index))?initials.toUpperCase().split('').join(' '):token);
}
function phrases(text){
 const chunks=[];
 for(const sentence of chartPronunciation(text).trim().replace(/([.!?])\s+/g,'$1\u0001').split('\u0001')){
  let tail=sentence;
  // Give the first inference a shorter clause without splitting grouped prices.
  if(!chunks.length&&tail.length>=120){
   const pause=/^.{39,79}?(?:,| —)(?=\s)/u.exec(tail);
   if(pause){
    chunks.push(pause[0]);tail=tail.slice(pause[0].length).trimStart();
   }
  }
  while(tail.length>185){
   const pause=tail.lastIndexOf(', ',184);
   let i=pause>=110?pause+1:tail.lastIndexOf(' ',185);if(i<70)i=185;
   chunks.push(tail.slice(0,i));tail=tail.slice(i).trimStart();
  }
  if(tail)chunks.push(tail);
 }
 // Start the first phrase immediately. Combine short sentences behind it so
 // the voice can handle their pauses without starting a new inference per word.
 const parts=chunks.slice(0,1);
 for(let i=1;i<chunks.length;){
  let part=chunks[i++],count=1;
  while(i<chunks.length&&count<4&&part.length+1+chunks[i].length<=48&&
    /[.!?]$/.test(part)&&/[.!?]$/.test(chunks[i])){
   part+=' '+chunks[i++];count++;
  }
  parts.push(part);
 }
 return parts;
}
// Keep margins around soft consonants. Only shorten quiet edges of
// generated 24 kHz speech, never pauses inside a phrase.
function speechEdges(samples){
 const n=samples.length;
 if(n<4800)return samples;
 const limit=Math.min(n,15600);
 let first=0,last=n;
 while(first<limit&&Math.abs(samples[first])<0.0005)first++;
 while(n-last<limit&&Math.abs(samples[last-1])<0.0005)last--;
 if(first===limit||n-last===limit||last-first<1200)return samples;
 return samples.subarray(Math.max(0,first-1320),Math.min(n,last+2280));
}
function phraseGap(part){
 if(/[?!]$/.test(part))return 0.14;
 if(/\.$/.test(part))return 0.095;
 return /[,;:]$/.test(part)?0.055:0.015;
}
const greetingLines=['Good morning.','What’s on your mind?','Good afternoon.','Good evening.','Still up?','Hey.','I’m listening.','Go ahead, I’m all ears.','I’m here.'];
function create(){
 let greetings=null,zoneClips=null,replyClips=null,priceClips=null;
 // Recognize whole chart readbacks only. Never round, regroup or infer a price.
 function priceSequence(text,job){
  const prices=priceClipsFor(text,job);
  if(prices||!text||text.length>220||job.speed!==1)return prices;
  // A short answer may combine prerecorded questions, status lines and exact prices.
  // Never strip unknown text or claim a partial match is ready.
  const lines=text.replace(/([.!?]) /g,'$1\u0000').split('\u0000');
  if(lines.length<2||lines.length>4)return null;
  let fixed=0;
  const sequence=[];
  for(const line of lines){
   const data=fixedAudio(line,job);
   if(data){fixed++;sequence.push({data,gap:phraseGap(line)});}
   else{
    const clips=priceClipsFor(line,job);
    if(!clips)return null;
    sequence.push(...clips);
   }
  }
  return fixed&&sequence.length<=64?sequence:null;
 }
 function priceClipsFor(text,job){
  const bank=priceClips?.[job.voice];
  if(!bank||job.speed!==1||!text||text.length>150||(ctx&&typeof ctx.decodeAudioData!=='function'))return null;
  const parts=[],lines=text.split('. ').map((line,i,all)=>i+1<all.length?line+'.':line);
  if(lines.length>3)return null;
  const push=(data,gap)=>parts.push({data,gap});
  const number=raw=>{
   for(const c of raw)push(bank[c==='.'?10:Number(c)],c==='.'?.035:.008);
   parts.at(-1).gap=.095;
  };
  for(const line of lines){
   if(line==='I marked the chart.'&&lines.length>1&&!parts.length){push(fixedAudio(line,job),.095);continue;}
   const edge=/^(Supply|Demand) (low|high) ((?:0|[1-9]\d{0,8})(?:\.\d{1,8})?)\.$/.exec(line);
   if(edge){
    push(bank[18+(edge[1]==='Demand'?2:0)+(edge[2]==='high'?1:0)],.04);
    number(edge[3]);continue;
   }
   const m=/^(Supply|Demand)(?: (starts at|breaks on a close above|breaks on a close below))? ((?:0|[1-9]\d{0,8})(?:\.\d{1,8})?)(?: to ((?:0|[1-9]\d{0,8})(?:\.\d{1,8})?))?\.$/.exec(line);
   if(!m)return null;
   const [,label,verb,a,b]=m,side=Number(label==='Demand');
   if(!!verb===!!b||verb?.startsWith('breaks')&&verb!==(side?'breaks on a close below':'breaks on a close above'))return null;
   push(bank[(b?11:verb==='starts at'?16:14)+side],.04);
   number(a);
   if(b){push(bank[13],.032);number(b);}
  }
  return parts.length<=64&&parts.every(p=>typeof p.data==='string'&&p.data.length>100&&p.data.length<48000)?parts:null;
 }
 async function playPrices(job,sequence){
  // Decode every distinct clip before starting so a bad digit cannot leave a partial price.
  const pending=new Map();
  for(const {data} of sequence)if(!pending.has(data))pending.set(data,decodeFixed(data));
  let sounds;
  try{sounds=await Promise.all(sequence.map(p=>pending.get(p.data)));}catch{return false;}
  if(current!==job)return true;
  for(const [i,sound] of sounds.entries()){
   play(sound,sequence[i].gap,true);
   if(current!==job)return true;
  }
  job.done=true;prepare(job);finish();return true;
 }
 // Only bundled, public recordings can enter this cache. Never retain a generated answer here.
 const decoded=new Map(),decoding=new Map();
 function fixedAudio(part,job){
  if(job.speed!==1||(ctx&&typeof ctx.decodeAudioData!=='function'))return null;
  const index=greetingLines.indexOf(part);
  const data=index>=0?greetings?.[job.voice]?.[index]:zoneClips?.[job.voice]?.[part]??replyClips?.[job.voice]?.[part];
  return typeof data==='string'&&data.length>100&&data.length<48000?data:null;
 }
 function replyStart(part,job){
  return !!(replyClips?.[job.voice]?.[part]&&fixedAudio(part,job));
 }
 async function decodeFixed(data){
  const hit=decoded.get(data);
  if(hit){decoded.delete(data);decoded.set(data,hit);return hit;}
  if(decoding.has(data))return decoding.get(data);
  const task=decodeRecording(data,ctx);
  decoding.set(data,task);
  try{return await task;}finally{if(decoding.get(data)===task)decoding.delete(data);}
 }
 async function decodeRecording(data,owner){
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  const sound=await owner.decodeAudioData(bytes.buffer);
  if(!(sound?.duration>0.12&&sound.duration<6&&sound.numberOfChannels===1))throw Error('Invalid prompt audio');
  if(owner===ctx){
   recordingOffset(sound);
   if(decoded.size>=8)decoded.delete(decoded.keys().next().value);
   decoded.set(data,sound);
  }
  return sound;
 }
 // Only look up packaged recordings. No inference, playback or downloads.
 function primeClips(clips){
  if(!ctx||ctx.state==='closed'||!ready)return;
  for(const data of new Set(clips)){
   if(decoding.size>=3)break;
   if(data&&!decoded.has(data)&&!decoding.has(data))decodeFixed(data).catch(()=>{});
  }
 }
 function prime(text,voice,speed){
  if(!ready||!ctx||!voice||!text||text.length>400)return;
  const job={voice,speed},exact=fixedAudio(text,job);
  if(exact)return primeClips([exact]);
  const sequence=priceSequence(text,job);
  if(sequence)return primeClips(sequence.map(p=>p.data));
  primeClips(phrases(text).slice(0,2).map(part=>fixedAudio(part,job)));
 }
 async function playGreeting(job){
  const prefix=replyStart(job.parts[0],job);
  const pair=prefix&&job.parts.length===2&&fixedAudio(job.parts[1],job);
  const encoded=(prefix&&!pair?job.parts.slice(0,1):job.parts).map(part=>fixedAudio(part,job));
  if(!encoded.length||encoded.length>2||!encoded.every(Boolean))return false;
  let sounds;
  try{
   sounds=await Promise.all(encoded.map(decodeFixed));
  }catch{return false;}
  if(current!==job)return true;
  job.sounds=null;
  for(const [i,sound] of sounds.entries()){
   play(sound,phraseGap(job.parts[i]),true);
   if(current!==job)return true;
  }
  if(prefix&&job.parts.length>sounds.length){
   job.parts.splice(0,sounds.length);
   sendParts(job);
  }else{job.done=true;prepare(job);finish();}
  return true;
 }
 let worker,ctx,loading,ready=false,cached=false,current,seq=0,waiter;
 const nodes=new Set();
 // One spoken chunk can contain four sentences. Keep their audio only in memory.
 const recent=new Set();
 let ahead=null,restart=null,waking=null;
 function resumeAudio(){
  if(!ctx||ctx.state==='closed'){
   ctx=new AudioContext();waking=null;
  }
  if(ctx.state==='running')return;
  if(waking)return waking;
  const task=Promise.resolve(ctx.resume()).finally(()=>{if(waking===task)waking=null;});
  waking=task;return task;
 }
 function drop(entry){clearTimeout(entry.timer);recent.delete(entry);}
 // A short interrupted line has not finished and cannot enter recent.
 // Retain one complete set of samples for a single explicit queue owner.
 let heldLine=null;
 function releaseLine(){
  if(heldLine)clearTimeout(heldLine.timer);
  heldLine=null;
 }
 function holdLine(){
  releaseLine();
  const job=current;
  if(!job?.done||job.forgotten||!job.generated||!job.sounds?.length||
     !job.text||job.text.length>180||!(job.duration>0&&job.duration<=12))return null;
  const {text,voice,speed,sounds}=job,token={},now=Date.now();
  const until=Math.min(now+10000,job.until??Infinity);
  if(until<=now)return null;
  const line=heldLine={token,text,voice,speed,sounds,until};
  line.timer=setTimeout(()=>{if(heldLine===line)releaseLine();},until-now);
  return token;
 }
 function reclaimLine(token,voice,speed){
  const line=heldLine;
  if(!line||token!==line.token)return;
  releaseLine();
  const now=Date.now();
  if(!ready||current||ahead||ctx?.state!=='running'||voice!==line.voice||speed!==line.speed||
     now>=line.until||line.until>now+10000)return;
  restart=line;
  Promise.resolve().then(()=>{if(restart===line)restart=null;});
 }
 function forget(){
  releaseLine();
  for(const entry of recent)drop(entry);
  if(ahead&&!ahead.done)worker?.postMessage({type:'cancel'});
  ahead=restart=null;
  if(current){current.sounds=null;current.nextSentence=null;current.forgotten=true;}
 }
 function stop(text,voice,speed){
  // A control may synchronously transfer one matching job. Detach every
  // source and callback even when its samples can be used again.
  const matches=item=>!!text&&ctx?.state==='running'&&item?.text===text&&item.voice===voice&&item.speed===speed;
  const keep=matches(ahead)?ahead:null;
  const replay=matches(current)&&current.done&&current.sounds?.length&&!current.forgotten?
   {text,voice,speed,sounds:current.sounds,until:current.until}:null;
  const cancel=!keep&&(ahead&&!ahead.done||current?.generated&&!current.done);
  current=null;ahead=keep;restart=replay;
  if(cancel)worker?.postMessage({type:'cancel'});
  if(keep||replay)Promise.resolve().then(()=>{
   if(keep&&ahead===keep){ahead=null;if(!keep.done)worker?.postMessage({type:'cancel'});}
   if(restart===replay)restart=null;
  });
  for(const n of nodes){n.onended=null;try{n.stop();}catch{}n.disconnect();}
  nodes.clear();
 }
 function dispose(){
  forget();
  decoded.clear();decoding.clear();waking=null;
  greetings=zoneClips=replyClips=priceClips=null;ready=false;loading?.abort();loading=null;stop();worker?.terminate();worker=null;
  waiter?.reject(Error('Cancelled'));waiter=null;
  ctx?.close().catch(()=>{});ctx=null;
 }
 function finish(){
  if(!current?.done||nodes.size)return;
  const call=current;current=null;
  const now=Date.now(),until=call.until??now+60000;
  if(call.sounds?.length&&until>now&&until<=now+60000){
   const {text,voice,speed,sounds,duration}=call;
   const entry={text,voice,speed,sounds,duration,until};
   let seconds=duration;
   for(const prior of recent)seconds+=prior.duration;
   for(const prior of recent){
    if(recent.size<4&&seconds<=45)break;
    seconds-=prior.duration;drop(prior);
   }
   recent.add(entry);
   entry.timer=setTimeout(()=>drop(entry),until-now);
  }
  // Only the synchronous queue advance may claim the prepared sentence.
  const prepared=ahead;
  try{call.end();}finally{
   if(prepared&&ahead===prepared){
    ahead=null;
    if(!prepared.done)worker?.postMessage({type:'cancel'});
   }
  }
 }
 function fail(){
  const error=current?.error;dispose();error?.();
 }
 function reusable(job){
  const clips=new Map(),now=Date.now();
  if(job.forgotten)return clips;
  for(const entry of recent){
   if(entry.until<=now||entry.until>now+60000){drop(entry);continue;}
   if(entry.voice!==job.voice||entry.speed!==job.speed)continue;
   const parts=entry.parts??(entry.parts=phrases(entry.text));
   if(parts.length!==entry.sounds.length)continue;
   parts.forEach((part,i)=>{
    if((clips.get(part)?.until||0)<entry.until)clips.set(part,{...entry.sounds[i],until:entry.until});
   });
  }
  return clips;
 }
 function sendParts(job){
  // Recheck at each worker boundary. A pending reply never pins expired audio.
  const clips=reusable(job);
  while(job.parts.length&&!job.forgotten&&clips.has(job.parts[0])){
   const {sound,gap,until}=clips.get(job.parts.shift());
   job.until=Math.min(job.until??until,until);
   if(job.sounds){
    job.duration+=sound.duration;
    if(job.duration<=45)job.sounds.push({sound,gap});else job.sounds=null;
   }
   play(sound,gap);
   if(current!==job)return;
  }
  if(!job.parts.length){
   if(!job.generated)job.sounds=null;
   job.done=true;prepare(job);finish();return;
  }
  // The verified worker accepts eight phrases per request. Keep the audio
  // timeline across requests but reject late messages from the previous one.
  job.id=++seq;
  job.generated=true;
  const nextHit=job.forgotten?-1:job.parts.findIndex(part=>clips.has(part));
  const parts=job.parts.splice(0,nextHit<0?8:Math.min(8,nextHit));
  job.gaps=parts.map(phraseGap);
  worker.postMessage({type:'say',id:job.id,parts,voice:job.voice,speed:job.speed});
 }
 function prepare(job){
  const text=job.nextSentence;
  if(!nodes.size||!text||text.length>400||text===job.text)return;
  const exact=fixedAudio(text,job);
  if(exact)return primeClips([exact]);
  const sequence=priceSequence(text,job);
  if(sequence)return primeClips(sequence.map(p=>p.data));
  // Speculate on one inference only. The rest waits for a matching handoff.
  const [first,...remaining]=phrases(text);
  if(!first)return;
  if(replyStart(first,job)||remaining.length<=1&&fixedAudio(first,job)&&remaining.every(part=>fixedAudio(part,job))){
   const pair=remaining.length===1&&fixedAudio(remaining[0],job);
   return primeClips([fixedAudio(first,job),pair]);
  }
  const parts=[first];
  const {voice,speed}=job;
  if(reusable(job).has(first))return;
  const id=++seq;
  ahead={id,text,voice,speed,parts,remaining};
  try{worker.postMessage({type:'say',id,parts,voice,speed});}catch{ahead=null;}
 }
 function message({data}){
  if(data.type==='ready'){
   if(waiter){greetings=data.greetings||null;zoneClips=data.zoneClips||null;replyClips=data.replyClips||null;priceClips=data.priceClips||null;}
   waiter?.resolve();return;
  }
  if(data.type==='failure'&&data.stage==='init'){waiter?.reject(Error(data.reason||'Model could not start'));return;}
  if(ahead&&ahead.id===data.id){
   if(data.type==='pcm'&&!ahead.samples)ahead.samples=data.samples;
   else if(data.type==='done'&&ahead.samples)ahead.done=true;
   else ahead=null;
   return;
  }
  if(!current||current.id!==data.id)return;
  if(data.type==='failure'){fail();return;}
  if(current.done)return;
  if(data.type==='done'){
   // Each submitted phrase must have delivered its own audio before completion.
   if(current.gaps?.length){fail();return;}
   if(current.parts?.length){
    try{sendParts(current);}catch{fail();}
   }else{current.done=true;prepare(current);finish();}
   return;
  }
  if(data.type!=='pcm')return;
  try{
   const samples=speechEdges(data.samples),gap=current.gaps.shift()??0.095;
   const sound=ctx.createBuffer(1,samples.length,24000);sound.copyToChannel(samples,0);
   if(current.sounds){
    current.duration+=sound.duration;
    if(current.duration<=45)current.sounds.push({sound,gap});else current.sounds=null;
   }
   play(sound,gap);
  }catch{fail();}
 }
 // Measure leading silence once per decoded recording, including repeated digits.
 const offsets=new WeakMap();
 function recordingOffset(sound){
  if(!sound.sampleRate||!sound.getChannelData)return 0;
  if(offsets.has(sound))return offsets.get(sound);
  const samples=sound.getChannelData(0),limit=Math.min(samples.length,Math.floor(.5*sound.sampleRate));
  let i=0;
  while(i<limit&&Math.abs(samples[i])<.0005)i++;
  const offset=i<limit?Math.max(0,i/sound.sampleRate-.055):0;
  offsets.set(sound,offset);return offset;
 }
 function play(sound,gap,bundled=false){
   const source=ctx.createBufferSource();source.buffer=sound;source.connect(ctx.destination);
   const at=Math.max(ctx.currentTime+0.02,current.next);
   const offset=bundled?recordingOffset(sound):0;
   current.lastEnd=at+sound.duration-offset;current.next=current.lastEnd+gap;
   nodes.add(source);source.onended=()=>{nodes.delete(source);source.disconnect();finish();};source.start(at,offset);
   const started=current.started;current.started=null;started?.();
 }
 async function install(progress,file=null,cachedOnly=false){
  if(loading||ready)return;
  const task=loading=new AbortController();
  const limit=setTimeout(()=>{if(loading===task)dispose();},240000);
  try{
   const pack=file?await importPack(file,task.signal,progress):cachedOnly?
    await fetchPack(task.signal,progress,true):await fetchPack(task.signal,progress);
   task.signal.throwIfAborted();progress(null);
   cached=pack.cached;
   const instance=worker=new Worker('/assets/companion-neural-worker.js?v=kokoro121e',{type:'module'});
   instance.onerror=()=>{
    if(worker!==instance)return;
    if(loading===task)waiter?.reject(Error('Voice worker unavailable'));else fail();
   };
   instance.onmessage=event=>{if(worker===instance)message(event);};
   await new Promise((resolve,reject)=>{waiter={resolve,reject};worker.postMessage({type:'init',buffers:pack.buffers},Object.values(pack.buffers));});
   task.signal.throwIfAborted();ready=true;
  }catch(e){if(loading===task)dispose();throw e;}
  finally{clearTimeout(limit);if(loading===task){loading=null;waiter=null;}}
 }
 async function say(text,voice,speed,end,error,started,nextSentence){
  const prepared=!current&&ahead&&ctx?.state==='running'&&ahead.text===text&&
   ahead.voice===voice&&ahead.speed===speed?ahead:null;
  const resumed=restart&&restart.text===text&&restart.voice===voice&&restart.speed===speed?restart:null;
  restart=null;
  if(prepared)ahead=null;else stop();
  const job=current={end,error,started,next:0,done:false,voice,speed,nextSentence};
  try{
   if(!ready||!styles.some(x=>x[0]===voice))throw Error();
   const wakingUp=resumeAudio();if(wakingUp)await wakingUp;
   if(current!==job)return;
   const now=Date.now();
   const replay=resumed&&(resumed.until==null||resumed.until>now&&resumed.until<=now+60000)?resumed:exactReplay(text,voice,speed,now);
   if(replay){
    for(const {sound,gap} of replay.sounds){
     play(sound,gap);
     if(current!==job)return;
    }
    job.done=true;prepare(job);finish();return;
   }
   const sequence=priceSequence(text,job);
   if(sequence&&(await playPrices(job,sequence)||current!==job))return;
   if(!job.forgotten&&text.length<=1800)Object.assign(job,{text,sounds:[],duration:0});
   if(prepared){
    job.generated=true;
    job.id=prepared.id;job.gaps=prepared.parts.map(phraseGap);job.parts=prepared.remaining;
    if(prepared.samples)message({data:{type:'pcm',id:job.id,samples:prepared.samples}});
    if(prepared.done&&current===job)message({data:{type:'done',id:job.id}});
    return;
   }
   const exact=fixedAudio(text,job);
   job.parts=exact?[text]:phrases(text);
   if(fixedAudio(job.parts[0],job)&&(await playGreeting(job)||current!==job))return;
   if(exact)job.parts=phrases(text);
   sendParts(job);
  }catch{if(current===job)fail();}
 }
 function waitingForAudio(){
  return !!current&&!current.done&&!nodes.size&&current.lastEnd!=null&&ctx.state==='running'&&ctx.currentTime>=current.lastEnd+.26;
 }
 function exactReplay(text,voice,speed,now=Date.now()){
  for(const entry of recent){
   if(entry.until<=now||entry.until>now+60000){drop(entry);continue;}
   if(entry.text===text&&entry.voice===voice&&entry.speed===speed)return entry;
  }
  return null;
 }
 // Check the first playable unit without starting a worker job or retaining text.
 function pendingTail(text,voice,speed){
  if(!ready||!text||!voice)return false;
  if(restart?.text===text&&restart.voice===voice&&restart.speed===speed||exactReplay(text,voice,speed))return false;
  if(ahead?.text===text&&ahead.voice===voice&&ahead.speed===speed)return !ahead.samples;
  const job={voice,speed},parts=phrases(text);
  if(parts.length<2||!replyStart(parts[0],job)||fixedAudio(text,job)||priceSequence(text,job))return false;
  if(parts.length===2&&fixedAudio(parts[1],job))return false;
  const known=reusable(job);
  return parts.slice(1).some(part=>!known.has(part));
 }
 function canStart(text,voice,speed){
  if(!ready||!text||!voice)return null;
  if(restart?.text===text&&restart.voice===voice&&restart.speed===speed||exactReplay(text,voice,speed))return true;
  if(ahead&&ahead.voice===voice&&ahead.speed===speed&&ahead.text===text)return true;
  const job={voice,speed},parts=phrases(text);
  if(fixedAudio(text,job)||priceSequence(text,job))return true;
  if(!parts.length)return null;
  return replyStart(parts[0],job)||(parts.length<=2&&parts.every(part=>fixedAudio(part,job)))||reusable(job).has(parts[0]);
 }
 // Check the cache directory without opening ten response bodies. Restore
 // still reads and verifies every entry before passing it to the worker.
 let checking;
 function saved(){
  if(checking)return checking;
  const task=(async()=>{
   try{
    const c=await caches.open(cacheName);
    const urls=names.map(n=>files[n][0]).map(p=>p.startsWith('https:')?p:prefix+p);
    if(typeof c.keys==='function'){
     try{
      const keys=new Set((await c.keys()).map(request=>request.url));
      return urls.every(url=>keys.has(url));
     }catch{}
    }
    return (await Promise.all(urls.map(url=>c.match(url)))).every(Boolean);
   }catch{return false;}
  })();
  checking=task;
  task.finally(()=>{if(checking===task)checking=null;});
  return task;
 }
 return {styles,holdLine,reclaimLine,prime,canStart,pendingTail,install,installCached:progress=>install(progress,null,true),say,stop,forget,waitingForAudio,saved,wake(){resumeAudio()?.catch(()=>{});},dispose,ready:()=>ready,cached:()=>cached,remove:async()=>{checking=null;dispose();await caches.delete(cacheName);}};
}
if(typeof Worker==='function'&&typeof AudioContext==='function'&&window.crypto?.subtle)window.AureumNeural=Object.freeze({create});
})();
