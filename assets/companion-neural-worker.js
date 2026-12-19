// Dedicated voice worker. Only fixed, verified assets enter this realm.
// The site serves this file with connect-src 'none'. Replies never enter a URL.
'use strict';
const files={
 'kokoro.web.js':['https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js','6067712fe4c43cdb36c762f860a5ab8d96ea1d9c8882466438eb9f3d0d20be8f'],
 'ort.mjs':['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort-wasm-simd-threaded.jsep.mjs','b69c8812bf2d8356dd248fef0abb35e22d1f05f9c593ca34d4b942f35ea93592'],
 'ort.wasm':['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort-wasm-simd-threaded.jsep.wasm','0663b902fb3937883a34375926bdfe3e1c86cd4c99cbc04c06a7cdf46c78bdde'],
 'config.json':['config.json','df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f'],
 'tokenizer.json':['tokenizer.json','77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34'],
 'tokenizer_config.json':['tokenizer_config.json','be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20'],
 'model_quantized.onnx':['onnx/model_quantized.onnx','fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'],
 'bm_george.bin':['voices/bm_george.bin','c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc'],
 'am_michael.bin':['voices/am_michael.bin','1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1'],
 'af_heart.bin':['voices/af_heart.bin','d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b']
};
let engine,sequence=0;
async function load(buffers){
 for(const [name,[,hash]] of Object.entries(files)){
  const bytes=buffers[name];
  if(!(bytes instanceof ArrayBuffer))throw Error('Missing '+name);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==digest)throw Error('Invalid '+name);
 }
 const asModule=name=>URL.createObjectURL(new Blob([buffers[name]],{type:'text/javascript'}));
 const moduleURL=asModule('kokoro.web.js'),ortURL=asModule('ort.mjs');
 const cache={match:async()=>undefined,put:async()=>{}};
 Object.defineProperty(self,'caches',{value:{open:async()=>cache}});
 self.fetch=async input=>{
  const key=new URL(typeof input==='string'?input:input.url||input.href,location.href).pathname.split('/').pop();
  if(!Object.hasOwn(files,key))return new Response(null,{status:404});
  const bytes=buffers[key];
  return new Response(bytes,{headers:{'content-type':key==='ort.wasm'?'application/wasm':key.endsWith('.json')?'application/json':'application/octet-stream','content-length':String(bytes.byteLength)}});
 };
 try{
  const {KokoroTTS,env}=await import(moduleURL);
  env.wasmPaths={mjs:ortURL,wasm:'https://voice.invalid/ort.wasm'};
  engine=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'wasm'});
  for(const k of Object.keys(buffers))if(!k.endsWith('.bin'))delete buffers[k];
 }finally{URL.revokeObjectURL(moduleURL);URL.revokeObjectURL(ortURL);}
}
let chain=Promise.resolve();
self.onmessage=({data})=>{
 const {type,id}=data;
 if(type==='cancel'){sequence++;return;}
 if(type==='init'){
  chain=load(data.buffers).then(()=>self.postMessage({type:'ready'})).catch(e=>self.postMessage({type:'failure',stage:'init',reason:String(e.message).slice(0,150)}));return;
 }
 if(type!=='say'||!engine||!['bm_george','am_michael','af_heart'].includes(data.voice))return;
 const ticket=++sequence;
 chain=chain.then(async()=>{
  for(const sentence of data.parts.slice(0,8)){
   if(ticket!==sequence)return;
   const audio=await engine.generate(sentence.slice(0,220),{voice:data.voice,speed:Math.min(1.2,Math.max(0.8,data.speed||1))});
   if(ticket!==sequence)return;
   const samples=audio.audio.slice();
   if(!samples.length||samples.length>24000*45||!samples.every(Number.isFinite))throw Error('Invalid audio');
   self.postMessage({type:'pcm',id,samples},[samples.buffer]);
  }
  if(ticket===sequence)self.postMessage({type:'done',id});
 }).catch(()=>{if(ticket===sequence)self.postMessage({type:'failure',stage:'speech',id});});
};
