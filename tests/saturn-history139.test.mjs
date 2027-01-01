import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

// Replace only the module loader to simulate a stalled browser import in Node's VM.
const source=readFileSync(new URL('../assets/saturn-market.js',import.meta.url),'utf8')
  .replace(/import\('\.\/saturn-deribit\.mjs[^']*'\)/,'loadModule()');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function page(){
  const timers=new Map(),requests=[],modules=[],samples=[];
  const root=vm.createContext({AbortController,AbortSignal,document:{},
    setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);},
    fetch:(_,opts)=>new Promise(resolve=>requests.push({resolve,signal:opts.signal})),
    loadModule:()=>new Promise(resolve=>modules.push(()=>resolve({
      deribitHistory:()=>new Promise(done=>samples.push(done))
    })))});
  vm.runInContext(source,root);
  const api=root.AureumSaturnMap,cx={market:()=>'btc',interval:()=>'1h'};
  const ask=()=>api.turn('show liquidation history',{chartState:()=>({ready:true}),drawingChart:()=>cx});
  const at=Date.now(),data={market:'btc',at,venues:[{
    venue:'Gate',unit:'USDT',partial:false,from:at-86400000,to:at,count:1,long:250,short:0,peaks:[]
  }]};
  function fire(ms){
    const match=[...timers].find(([,delay])=>delay===ms);
    assert.ok(match,'missing deadline '+ms);match[0]();
  }
  return {timers,requests,modules,samples,api,ask,data,fire};
}
for(const phase of ['request','body'])test('history deadline releases a stalled '+phase,async()=>{
  const p=page(),reply=p.ask();
  if(phase==='body'){
    p.requests[0].resolve({ok:true,json:()=>new Promise(()=>{})});await tick();
  }
  p.fire(14500);
  assert.match(await reply,/unavailable/);
  assert.equal(p.requests[0].signal.aborted,true);assert.equal(p.timers.size,0);
  p.requests[0].resolve(Response.json(p.data));await tick();
  assert.equal(p.modules.length,0);
});
for(const phase of ['import','sample'])test('optional '+phase+' deadline preserves Gate and blocks late results',async()=>{
  const p=page(),reply=p.ask();
  p.requests[0].resolve(Response.json(p.data));await tick();
  assert.equal(p.modules.length,1);
  if(phase==='sample'){p.modules[0]();await tick();assert.equal(p.samples.length,1);}
  p.fire(phase==='sample'?14500:4500);
  const result=await reply;
  assert.match(result,/Gate .*250 USDT.*Deribit sample unavailable/s);
  if(phase==='import')p.modules[0]();
  else p.samples[0]({...p.data.venues[0],venue:'Deribit',unit:'USD'});
  await tick();
  assert.equal(p.samples.length,phase==='sample'?1:0);
  assert.equal(await p.ask(),result);assert.equal(p.requests.length,1);
  p.api.clearHistory();assert.equal(p.timers.size,0);
});
for(const phase of ['request','import'])test('explicit clear releases a stalled '+phase+' without retaining data',async()=>{
  const p=page(),reply=p.ask();
  if(phase==='import'){p.requests[0].resolve(Response.json(p.data));await tick();}
  p.api.clearHistory();
  assert.match(await reply,/changed|cancelled/);
  assert.equal(p.timers.size,0);
  const next=p.ask();assert.equal(p.requests.length,2);
  p.api.clearHistory();assert.match(await next,/cancelled/);
});
