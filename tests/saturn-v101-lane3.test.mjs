import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw 2 support levels and 2 resistance levels over 20 bars';
async function page(){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104},20:{high:120,low:80,close:100}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const finish=(close,low=close,high=close)=>{
  const t=bars.at(-1).time;
  Object.assign(bars.at(-1),{open:close,close,low,high});
  bars.push({time:t+60,open:100,close:100,low:1,high:999});
 };
 Object.assign(bars[4],{close:102,high:102});Object.assign(bars[7],{close:98,low:98}); await ok(command);await ok('approve drawing');
 return {bars,layers,state,cx,env,ask,plan,ok,finish};
}
async function prepare(preview=false){
 const p=await page();
 await p.ok('mark supply and demand zones over the last 20 candles');await p.ok('approve drawing');
 await p.ok('draw fib from support 2 to resistance 2');
 if(!preview)await p.ok('approve drawing');
 return p;
}
const band='draw a Fibonacci band between 38.2% and 61.8%';
const confirm='confirm fib band 38.2% to 61.8% from 98.584 to 101.416 on panel 2';
test('readback names approved drawing and every included percentage without attaching',async()=>{
 const p=await prepare();
 assert.match(await p.ok(band),/drawing 3 .*38.2% at 101.416, 50% at 100, 61.8% at 98.584.*Width 2.832/);
 assert.equal(p.layers.length,3);
});
test('box alias normalizes descending bounds, exact confirmation and undo preserve originals',async()=>{
 const p=await prepare(),before=p.layers.slice();
 await p.ok('preview fib box from 61.8 to 38.2 on drawing 3');await p.ok(confirm);
 assert.equal(p.layers.length,4);await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,before);
});
test('paint spans older anchor to right edge with label and internal lines',async()=>{
 const p=await prepare();
 p.cx.chart={timeScale:()=>({timeToCoordinate:t=>(t-p.bars[0].time)/60})};p.cx.series.priceToCoordinate=v=>200-v;
 await p.ok(band);await p.ok('approve drawing');
 const ops=[],context={};
 for(const k of ['save','beginPath','moveTo','lineTo','stroke','fillRect','fillText','restore'])context[k]=(...a)=>ops.push([k,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 assert.deepEqual(ops.filter(x=>x[0]==='moveTo').map(x=>x[2]),[98.584,100,101.416]);
 assert.deepEqual(ops.find(x=>x[0]==='fillRect').slice(1,4),[3,98.584,497]);
 assert.match(ops.find(x=>x[0]==='fillText')[1],/Fib 38.2%.*61.8%.*98.584 to 101.416/);
});
test('reverse asymmetric percentages recalculates prices without changing source',async()=>{
 const p=await prepare();await p.ok('draw fib band 0-50');
 assert.match(await p.ok('reverse the band'),/reversed.*0% at 94.*50% at 100/);
 await p.ok('approve drawing');
 assert.match(await p.ok('compare fib 0% to resistance 2'),/106.*exact match/);
});
test('nested resize and flip edits undo separately',async()=>{
 const p=await prepare();await p.ok(band);
 assert.match(await p.ok('use 23.6% to 78.6%'),/23.6% at 103.168.*78.6% at 96.568/);
 await p.ok('flip the band');assert.match(await p.ok('undo band edit'),/23.6% at 103.168/);
 assert.match(await p.ok('undo band edit'),/38.2% at 101.416.*Width 2.832/);
});
test('unplotted or identical percentages cannot replace the draft or reset its deadline',async()=>{
 const p=await prepare();await p.ok(band);p.env.now=()=>26000;
 for(const q of ['use 42 to 50','use 50 to 50'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('review fib band'),/Width 2.832.*5 seconds left/);
});
test('wrong price, panel and direction fail exact confirmation',async()=>{
 const p=await prepare();await p.ok(band);
 for(const q of [confirm.replace('98.584','98.585'),confirm.replace('panel 2','panel 1')])assert.equal((await p.ask(q)).ok,false);
 await p.ok('reverse fib band');assert.equal((await p.ask(confirm)).ok,false);assert.equal(p.layers.length,3);
});
test('unapproved retracement and unrelated drawing cannot back a band',async()=>{
 const p=await prepare(true);assert.equal((await p.ask(band)).ok,false);await p.ok('approve drawing');
 assert.equal((await p.ask('draw fib band 0 to 100 on drawing 2')).ok,false);
});
test('stale approval cannot commit newer edit and cancellation leaves no band',async()=>{
 const p=await prepare();await p.ok(band);const old=p.plan('approve drawing');
 await p.ok('use 0 to 100');assert.equal((await tasks.run(old,p.env)).ok,false);
 await p.ok('cancel fib band');assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,3);
});
test('historical changes and new candle block approval',async()=>{
 for(const change of [p=>p.bars[3].low--,p=>p.finish(103)]){
 const p=await prepare();await p.ok(band);change(p);assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,3);
 }
});
test('expiry and switched panel block approval',async()=>{
 for(const change of [p=>p.env.now=()=>31000,p=>p.state.activeChart=1]){
 const p=await prepare();await p.ok(band);change(p);assert.equal((await p.ask('approve drawing')).ok,false);
 }
});
test('synchronous refresh rolls back only the band',async()=>{
 const p=await prepare(),before=p.layers.slice();await p.ok(band);
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[5].low--;};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,before);
});
test('queued numbered request does not adopt a replacement at the same index',async()=>{
 const p=await prepare();const queued=p.plan('draw fib band 0 to 50 on drawing 3');
 await p.ok('undo Saturn drawing');await p.ok('draw fib from resistance 2 to support 2');await p.ok('approve drawing');
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.match(await p.ok('draw fib band 0 to 50 on drawing 3'),/0% at 94/);
});
