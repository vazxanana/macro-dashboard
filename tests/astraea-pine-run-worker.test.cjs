'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const fs=require('node:fs');
const {run}=require('../assets/astraea-pine-run-client');
const {solve}=require('../assets/astraea-pine-run-worker');
const MS=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const bundle=require.resolve('../out/assets/astraea-pine-run-worker.js');
const bars=Array.from({length:90},(_,i)=>({time:1704067200+i*60,open:100,high:101+i*.1,low:99,close:100+i*.02}));
const setup={bars,baseSec:60,options:{scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,mintick:.01}};
function factory(onStart=()=>{}){
 return ()=>{
  const worker=new Worker(`
   const {parentPort,workerData}=require('node:worker_threads'),fs=require('node:fs'),vm=require('node:vm');
   const context=vm.createContext({postMessage:m=>parentPort.postMessage(m)});
   vm.runInContext(fs.readFileSync(workerData,'utf8'),context);
   parentPort.on('message', data=> {parentPort.postMessage({started:true});context.onmessage({data});});
  `,{eval:true,workerData:bundle});
  const proxy={postMessage:m=>worker.postMessage(m),terminate:()=>worker.terminate()};
  worker.on('message',m=>{if(m.started)onStart();else proxy.onmessage?.({data:m});});
  worker.on('error',e=>proxy.onerror?.(e));
  return proxy;
 };
}
test('built static worker returns same HTF plots and simulated order results as direct modules',async()=>{
 const source=`//@version=6
strategy("Off-thread")
if bar_index % 20 == 1
    strategy.entry("long",strategy.long,qty=1)
if bar_index % 20 == 5
    strategy.close("long")
plot(request.security("","5",high-low))
`;
 const request={...setup,source};
 const prepared=H.prepare(source,bars,MS,60);
 const expected=MS.run('pine',prepared.source,prepared.bars,{...setup.options,baseSec:60,externalSeries:prepared.externalSeries});
 const actual=await run(request,{createWorker:factory()});
 assert.deepEqual(actual,expected);
 assert.equal(actual.strategy.trades.length,5);
 const built=fs.readFileSync(bundle,'utf8');
 for(const path of ['ms-script','astraea-htf','astraea-pine-run-worker']) assert.ok(built.includes(fs.readFileSync(require.resolve('../assets/'+path),'utf8')));
 assert.doesNotMatch(built,/\bimportScripts\s*\(/);
});
test('running workers are terminated on cancellation and a fresh run succeeds',async()=>{
 const source='//@version=6\nindicator("Busy")\nfor i=0 to 20000\n    for j=0 to 20000\n        x=i*j\nplot(close)';
 const controller=new AbortController();
 await assert.rejects(run({...setup,source},{signal:controller.signal,createWorker:factory(()=>controller.abort())}),{name:'AbortError'});
 const next=await run({...setup,source:'//@version=6\nindicator("Fresh")\nplot(close)'},{createWorker:factory()});
 assert.deepEqual(next.plots[0].v,bars.map(b=>b.close));
});
test('timeout terminates worker and stale replies do not settle the request',async()=>{
 let terminated=0;
 const createWorker=()=>({terminate(){terminated++;},postMessage(m){this.onmessage({data:{id:m.id+1,ok:true,result:{wrong:true}}});}});
 await assert.rejects(run(setup,{createWorker,timeoutMs:10}),/timed out/);
 assert.equal(terminated,1);
});
test('unmapped errors retain safe messages, local line evidence and never raise execution cap',async()=>{
 const noSymbol={...setup,source:'//@version=6\nindicator("Error")\nplot(noSymbol)' };
 await assert.rejects(run(noSymbol,{createWorker:factory()}),e=>/Unknown/.test(e.message)&&e.pineEditorLine===3);
 assert.throws(()=>solve({...setup,source:'//'+'x'.repeat(1000001)},MS,H),/1,000,000 characters/);
});
test('built Pine Run worker uses the current lookback after a series length changes',async()=>{
 const source=`//@version=6
indicator("Variable windows")
length = bar_index == 5 ? 2 : 4
plot(ta.wma(close,length))
`;
 const closes=[22,17,5,11,13,16,19];
 const bars=Array.from({length:60},(_,i)=>{const close=closes[i%closes.length];return {time:1704067200+i*60,open:close,high:close,low:close,close};});
 const actual=await run({...setup,source,bars},{createWorker:factory()});
 assert.deepEqual(actual.plots[0].v.slice(0,7),[null,null,null,11.5,11.2,15,16.1]);
});
test('the built Pine worker identifies a weekly chart and converts fixed intervals',async()=>{
 const source='//@version=6\nindicator("Weekly frame")\nplot(timeframe.isweekly and timeframe.period == "1W" ? timeframe.in_seconds("W") : 0)';
 const weekly=bars.map((b,i)=>({...b,time:i*604800}));
 const actual=await run({...setup,source,bars:weekly,baseSec:604800},{createWorker:factory()});
 assert.deepEqual(actual.plots[0].v,Array(weekly.length).fill(604800));
});
test('the built Pine worker preserves versioned Boolean history defaults',async()=>{
 const source=v=>'//@version='+v+'\nindicator("Boolean history")\nbool first = barstate.isfirst\nplot(first[1])\nplot(close[1])';
 for(const v of [5,6]){
  const actual=await run({...setup,source:source(v)},{createWorker:factory()});
  assert.deepEqual(actual.plots[0].v.slice(0,3),[v===6?0:null,1,0]);
  assert.equal(actual.plots[1].v[0],null);
 }
});
test('the built Pine worker applies fractional division rules per source version',async()=>{
 for(const v of [5,6]){
  const source='//@version='+v+'\nindicator("Division")\nn=input.int(2)\nplot(5/2)\nplot(5.0/2)\nplot(5/n)';
  const actual=await run({...setup,source},{createWorker:factory()});
  assert.deepEqual(actual.plots.map(p=>p.v[0]),[v===5?2:2.5,2.5,2.5]);
 }
});
test('the built Pine worker enforces a conditional literal direction before the first order',async()=>{
 const source='//@version=6\nstrategy("Direction")\nif bar_index > 100\n    strategy.risk.allow_entry_in(value=strategy.direction.long)\nif bar_index == 0\n    strategy.entry("Block short",strategy.short)\nplot(strategy.position_size)';
 const actual=await run({...setup,source},{createWorker:factory()});
 assert.deepEqual(actual.plots[0].v,Array(bars.length).fill(0));
 assert.deepEqual(actual.strategy.trades,[]);
});
test('the built Pine worker fills a same-event pair of price entries despite pyramiding one',async()=>{
 const source='//@version=6\nstrategy("Price event",pyramiding=1)\nif bar_index == 0\n    strategy.entry("A",strategy.long,limit=99,qty=1)\n    strategy.entry("B",strategy.long,limit=99,qty=1)\nplot(strategy.position_size)';
 const actual=await run({...setup,source},{createWorker:factory()});
 assert.deepEqual(actual.plots[0].v.slice(0,3),[0,2,2]);
 assert.deepEqual(actual.strategy.trades.map(t=>t.id),['A','B']);
});
