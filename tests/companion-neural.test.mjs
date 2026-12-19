import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const source=fs.readFileSync('assets/companion-neural.js','utf8');
const worker=fs.readFileSync('assets/companion-neural-worker.js','utf8');
function setup(fetch){
 const window={crypto:webcrypto};
 vm.runInNewContext(source,{window,crypto:webcrypto,AbortController,Response,fetch,Blob,setTimeout,clearTimeout,Worker:class{constructor(){throw Error('unexpected worker')}},AudioContext:class{}});
 return window.AureumNeural.create();
}
test('speech files are pinned and worker independently checks the same manifest',()=>{
 const manifest=s=>s.match(/const files=\{[\s\S]+?\n\};/)[0];
 assert.equal(manifest(source),manifest(worker));
 assert.ok(manifest(source).match(/[a-f0-9]{64}/g).length>=9);
 assert.match(worker,/crypto.subtle.digest/);
});
test('no download before opt-in, credentials omitted and bad bytes rejected',async()=>{
 const requests=[];
 const voice=setup(async(url,options)=>{requests.push({url,options});return new Response('broken');});
 assert.equal(requests.length,0);
 await assert.rejects(voice.install(()=>{}),/Verification failed/);
 assert.equal(voice.ready(),false);
 assert.equal(requests.length,3);
 for(const {url,options} of requests){
  assert.equal(new URL(url).hostname,'cdn.jsdelivr.net');
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.ok(options.signal.aborted);
 }
});
test('dispose cancels pending download and allows retry',async()=>{
 const voice=setup(async(_,opts)=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('cancelled')))));
 for(let i=0;i<2;i++){
  const pending=voice.install(()=>{});
  await new Promise(resolve=>setImmediate(resolve));
  voice.dispose();
  await assert.rejects(pending,/cancelled/);
  assert.equal(voice.ready(),false);
 }
});
