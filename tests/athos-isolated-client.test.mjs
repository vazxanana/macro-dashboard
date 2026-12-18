import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {pagePolicy} from '../cloudflare/src/page-policy.mjs';
const code=fs.readFileSync('assets/py-run.js','utf8');
const origin='https://aureum-python-sandbox.meridianx-cloudflare.workers.dev';
function harness(){
 const frames=[],listeners=new Map(),timers=new Map();let id=0;
 const window={location:{hostname:'aureumdesk.co.uk',origin:'https://aureumdesk.co.uk'},addEventListener(k,f){listeners.set(k,f)},removeEventListener(k,f){if(listeners.get(k)===f)listeners.delete(k)},document:{createElement(){return {setAttribute(k,v){this[k]=v},contentWindow:{sent:[],postMessage(d,target){this.sent.push({d,target})}},remove(){this.removed=true}}},body:{appendChild(f){frames.push(f)}}}};
 vm.runInNewContext(code,{window,URL,encodeURIComponent,Worker:function(){throw Error('Forbidden same-origin fallback')},setTimeout(fn){timers.set(++id,fn);return id},clearTimeout(i){timers.delete(i)}});
 return {api:window.CPPY,frames,listeners,timers,emit(frame,data,o=origin,s=frame.contentWindow){listeners.get('message')?.({origin:o,source:s,data})}};
}
const bars=[{time:1,open:1,high:1,low:1,close:1},{time:2,open:2,high:2,low:2,close:2}];
test('production relay waits for exact source and origin, validates output and disposes',async()=>{
 const h=harness(),p=h.api.run('def signals(bars): return [0,1]',bars),f=h.frames[0];
 assert.equal(f.sandbox,'allow-scripts allow-same-origin');
 assert.equal(f.contentWindow.sent.length,0);
 h.emit(f,{sandboxReady:true},'https://evil.example');h.emit(f,{sandboxReady:true},origin,{});
 assert.equal(f.contentWindow.sent.length,0);
 h.emit(f,{sandboxReady:true});const req=f.contentWindow.sent[0];assert.equal(req.target,origin);
 h.emit(f,{id:req.d.id,ready:true});h.emit(f,{id:req.d.id,ok:true,values:[0,1]});
 assert.deepEqual(Array.from(await p),[0,1]);assert.equal(f.removed,true);assert.equal(h.listeners.size,0);
});
test('cancel destroys isolated frame and queued jobs without fallback',async()=>{
 const h=harness(),p=h.api.run('pass',bars);h.api.cancel();await assert.rejects(p,/cancelled/);
 assert.equal(h.frames[0].removed,true);assert.equal(h.listeners.size,0);assert.equal(h.timers.size,0);
});
test('only Python-marked pages permit exact sandbox origin',()=>{
 const base="default-src 'self'; script-src 'self'; frame-src 'self'; object-src 'none'";
 const pages={'/tester.html':"script-src 'self' 'wasm-unsafe-eval'",'/plain.html':"script-src 'self'"};
 assert.ok(pagePolicy(base,pages,'/tester.html',200).includes("frame-src 'self' "+origin));
 assert.ok(!pagePolicy(base,pages,'/plain.html',200).includes(origin));
});

test('scoped abort closes only the active production frame and continues queued work',async()=>{
 const h=harness(),controller=new AbortController();
 const first=h.api.run('def signals(bars): return [1,0]',bars,'signals',controller.signal);
 const next=h.api.run('def signals(bars): return [0,1]',bars);
 const abandoned=h.frames[0],rejected=assert.rejects(first,/cancelled/);
 controller.abort();await rejected;
 assert.equal(abandoned.removed,true);
 assert.equal(h.frames.length,2);
 const current=h.frames[1];
 h.emit(abandoned,{sandboxReady:true});
 assert.equal(current.contentWindow.sent.length,0);
 h.emit(current,{sandboxReady:true});
 const req=current.contentWindow.sent[0];
 h.emit(current,{id:req.d.id,ready:true});
 h.emit(current,{id:req.d.id,ok:true,values:[0,1]});
 assert.deepEqual(Array.from(await next),[0,1]);
 assert.equal(current.removed,true);
 assert.equal(h.listeners.size,0);
 assert.equal(h.timers.size,0);
});
