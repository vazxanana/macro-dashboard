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
const styles=[['bm_george','George','en-GB'],['am_michael','Michael','en-US'],['af_heart','Heart','en-US']];
async function fetchPack(signal,progress){
 const buffers={};let total=0,index=0,cache;
 try{cache=await caches.open(cacheName);}catch{}
 async function next(){
  while(index<names.length){
   signal.throwIfAborted();
   const key=names[index++],[path,hash]=files[key];
   const url=path.startsWith('https:')?path:prefix+path;
   const saved=await cache?.match(url).catch(()=>null);
   let bytes=saved?await saved.arrayBuffer():null;
   if(!bytes){
    const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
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
   if(hash!==digest){await cache?.delete(url).catch(()=>{});throw Error('Verification failed for '+key);}
   signal.throwIfAborted();
   if(!saved&&cache)try{await cache.put(url,new Response(bytes));}catch{cache=null;}
   buffers[key]=bytes;
  }
 }
 await Promise.all([next(),next(),next()]);
 return {buffers,cached:!!cache};
}
function phrases(text){
 const chunks=[];
 for(const sentence of text.trim().replace(/([.!?])\s+/g,'$1\u0001').split('\u0001')){
  let tail=sentence;
  while(tail.length>185){
   let i=tail.lastIndexOf(' ',185);if(i<70)i=185;
   chunks.push(tail.slice(0,i));tail=tail.slice(i).trimStart();
  }
  if(tail)chunks.push(tail);
 }
 return chunks;
}
function create(){
 let worker,ctx,loading,ready=false,cached=false,current,seq=0,waiter;
 const nodes=new Set();
 function stop(){
  current=null;
  worker?.postMessage({type:'cancel'});
  for(const n of nodes){n.onended=null;try{n.stop();}catch{}n.disconnect();}
  nodes.clear();
 }
 function dispose(){
  ready=false;loading?.abort();loading=null;stop();worker?.terminate();worker=null;
  waiter?.reject(Error('Cancelled'));waiter=null;
  ctx?.close().catch(()=>{});ctx=null;
 }
 function finish(){
  if(!current?.done||nodes.size)return;
  const call=current;current=null;call.end();
 }
 function fail(){
  const error=current?.error;dispose();error?.();
 }
 function message({data}){
  if(data.type==='ready'){waiter?.resolve();return;}
  if(data.type==='failure'&&data.stage==='init'){waiter?.reject(Error(data.reason||'Model could not start'));return;}
  if(!current||current.id!==data.id)return;
  if(data.type==='failure'){fail();return;}
  if(data.type==='done'){current.done=true;finish();return;}
  if(data.type!=='pcm')return;
  try{
   const sound=ctx.createBuffer(1,data.samples.length,24000);sound.copyToChannel(data.samples,0);
   const source=ctx.createBufferSource();source.buffer=sound;source.connect(ctx.destination);
   const at=Math.max(ctx.currentTime+0.02,current.next);current.next=at+sound.duration+0.095;
   nodes.add(source);source.onended=()=>{nodes.delete(source);source.disconnect();finish();};source.start(at);
  }catch{fail();}
 }
 async function install(progress){
  if(loading||ready)return;
  const task=loading=new AbortController();
  const limit=setTimeout(()=>{if(loading===task)dispose();},240000);
  try{
   const pack=await fetchPack(task.signal,progress);task.signal.throwIfAborted();progress(null);
   cached=pack.cached;
   worker=new Worker('/assets/companion-neural-worker.js?v=kokoro121a',{type:'module'});
   worker.onerror=()=>{if(loading===task)waiter?.reject(Error('Voice worker unavailable'));else fail();};
   worker.onmessage=message;
   await new Promise((resolve,reject)=>{waiter={resolve,reject};worker.postMessage({type:'init',buffers:pack.buffers},Object.values(pack.buffers));});
   task.signal.throwIfAborted();ready=true;
  }catch(e){if(loading===task)dispose();throw e;}
  finally{clearTimeout(limit);if(loading===task){loading=null;waiter=null;}}
 }
 async function say(text,voice,speed,end,error){
  stop();const job=current={id:++seq,end,error,next:0,done:false};
  try{
   if(!ready||!styles.some(x=>x[0]===voice))throw Error();
   ctx=ctx||new AudioContext();if(ctx.state!=='running')await ctx.resume();
   if(current===job)worker.postMessage({type:'say',id:job.id,parts:phrases(text),voice,speed});
  }catch{if(current===job)fail();}
 }
 return {styles,install,say,stop,async saved(){try{const c=await caches.open(cacheName);return (await Promise.all(names.map(n=>{const p=files[n][0];return c.match(p.startsWith('https:')?p:prefix+p);}))).every(Boolean);}catch{return false;}},wake(){ctx=ctx||new AudioContext();ctx.resume().catch(()=>{});},dispose,ready:()=>ready,cached:()=>cached,remove:async()=>{dispose();await caches.delete(cacheName);}};
}
if(typeof Worker==='function'&&typeof AudioContext==='function'&&window.crypto?.subtle)window.AureumNeural=Object.freeze({create});
})();
