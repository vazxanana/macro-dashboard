import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
function fixture(){
 const hashes=new Map(),reads=[],started=[],progress=[];
 const cache={keys:async()=>urls.map(url=>({url})),match:async url=>{
  reads.push(url);
  return {arrayBuffer:async()=>Uint8Array.of(urls.indexOf(url)).buffer};
 },delete:async url=>{deleted.push(url)}};
 const deleted=[],window={crypto:{subtle:{digest:async(_,buffer)=>Buffer.from(hashes.get(new Uint8Array(buffer)[0]),'hex')}}};
 class Worker{
  postMessage({buffers}){started.push(buffers);this.onmessage({data:{type:'ready'}})}
  terminate(){}
 }
 runInNewContext(src.replace('const cacheName=', 'window.files=files;window.prefix=prefix;const cacheName='),{window,crypto:window.crypto,Worker,AudioContext:class{},AbortController,caches:{open:async()=>cache},setTimeout,clearTimeout});
 const urls=Object.values(window.files).map(([path,hash],i)=>{hashes.set(i,hash);return path.startsWith('https:')?path:window.prefix+path});
 const v=window.AureumNeural.create();
 return {v,urls,cache,reads,started,deleted,hashes,progress,restore:()=>v.installCached(n=>progress.push(n))};
}
test('Simultaneous Talk panels share one saved voice lookup without reading model data',async()=>{
 const {v,cache,reads}=fixture();
 let count=0;const keys=cache.keys;cache.keys=()=>{count++;return keys()};
 assert.deepEqual(await Promise.all([v.saved(),v.saved()]),[true,true]);
 assert.equal(count,1);assert.equal(reads.length,0);
 cache.keys=async()=> (await keys()).slice(1);
 assert.equal(await v.saved(),false);
});
test('Restricted directory access falls back to checking the expected files',async()=>{
 const {cache,v,reads,urls}=fixture();
 cache.keys=async()=>{throw Error()};
 assert.equal(await v.saved(),true);assert.deepEqual(reads,urls);
});
test('Cached restore starts with the model, verifies all files once and starts one voice',async()=>{
 const {restore,reads,started,urls,v,progress}=fixture();
 await restore();assert.match(reads[0],/onnx$/);
 assert.equal(new Set(reads).size,urls.length);assert.equal(reads.length,urls.length);
 assert.equal(started.length,1);assert.equal(Object.keys(started[0]).length,urls.length);
 assert.equal(v.ready(),true);assert.deepEqual(progress,[...urls.map((_,i)=>i+1),null]);
});
test('A listed but damaged style never reaches the worker',async()=>{
 const {v,restore,hashes,started,deleted,urls}=fixture();
 assert.equal(await v.saved(),true);
 hashes.set(9,'ff');await assert.rejects(restore(),/Verification failed/);
 assert.equal(v.ready(),false);assert.equal(started.length,0);assert.deepEqual(deleted,[urls[9]]);
});
test('Missing file during offline restore stops startup without a download',async()=>{
 const {cache,restore,started}=fixture();
 cache.match=async()=>null;
 await assert.rejects(restore(),/Incomplete cached voice pack/);assert.equal(started.length,0);
});
