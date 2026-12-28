import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const box=n=>'draw a box around the last '+n+' candles';
const range=n=>'mark the highs and lows of the last '+n+' candles';
function page(size){
 const bars=Array.from({length:size},(_,i)=>({time:1700000000+3600*i,high:22+i,low:18,open:20,close:21}));
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const layers=[];
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({timeToCoordinate:t=>t})},
  series:{attachPrimitive:x=>layers.push(x),detachPrimitive(){},priceToCoordinate:p=>p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=text=>tasks.run(tasks.plan(text),env);
 async function fits(...commands){
  const q=commands.join(' then '),items=tasks.plan(q)[0].recipes;
  const result=await ask(q);
  assert.equal(result.ok,false);
  return tasks.drawingFailure(result,items).map(x=>[x.index,x.fit]);
 }
 return {bars,layers,ask,fits};
}
test('distinct fits reserve all original windows and allow matching counts across different kinds',async()=>{
 const p=page(12);
 assert.deepEqual(await p.fits(box(30),box(20),box(12),box(10),range(20)),[[0,11],[1,9],[4,12]]);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('invalid earlier candle limits the longest verified fit',async()=>{
 const p=page(12);
 p.bars[4].high=1;
 assert.deepEqual(await p.fits(box(12),box(20)),[[0,7],[1,6]]);
 assert.equal((await p.ask(box(7)+' then '+box(6))).ok,true);
 assert.equal(p.layers.length,0);
});
test('stop at five and leave a failed drawing without a fit if no distinct window remains',async()=>{
 const p=page(6);
 assert.deepEqual(await p.fits(box(30),box(20),box(10)),[[0,6],[1,5],[2,null]]);
 assert.equal(p.layers.length,0);
});
test('skip an overlay already on the chart without replacing it',async()=>{
 const p=page(10);
 assert.equal((await p.ask(box(10))).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.deepEqual(await p.fits(box(20),box(30)),[[0,9],[1,8]]);
 assert.equal(p.layers.length,1);
});
