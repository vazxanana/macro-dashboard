import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const line='draw a trend line from low 10 candles ago to high 5 candles ago to close 1 candle ago';
const change='move point 1 to low 4 bars ago and point 2 to high 3 bars ago';
async function page(options={}){
 const bars=Array.from({length:16},(_,i)=>({time:1700000000+i*60,open:100+i,close:101+i,low:90+i,high:120+i}));
 if(options.small)bars[8].low=0.00000012;
 if(options.tie)bars[7].high=129;
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>200-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const paint=()=>{
   const ops=[],context={};for(const k of ['save','beginPath','moveTo','lineTo','fillRect','stroke','restore'])context[k]=(...a)=>ops.push([k,...a]);
   layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
   return ops.filter(a=>['moveTo','lineTo'].includes(a[0]));
 };
 await ok(line);assert.equal(layers.length,0);
 return {bars,layers,state,cx,env,ask,plan,ok,paint};
}
const confirm='confirm line on panel 2 low 4 at 101, high 3 at 132, close 1 at 115';
test('move overlapping points atomically, read exact values, approve and undo',async()=>{
 const p=await page();
 assert.match(await p.ok(change),/Revised together.*low 4 candles ago at 101.*high 3 candles ago at 132/);
 assert.ok((await p.ok('review exact anchors')).includes(confirm));
 assert.equal(p.layers.length,0);
 await p.ok(confirm);assert.equal(p.layers.length,1);
 assert.deepEqual(p.paint(),[['moveTo',11,99],['lineTo',12,68],['lineTo',14,85]]);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('batch undo and redo with selected original restore',async()=>{
 const p=await page();await p.ok(change);
 assert.match(await p.ok('undo edit'),/low 10 candles.*high 5 candles/);
 assert.match(await p.ok('redo edit'),/low 4 candles.*high 3 candles/);
 assert.match(await p.ok('restore original point one'),/low 10 candles.*high 3 candles/);
 assert.match(await p.ok('shift anchors 1 through 2 by 2 bars earlier'),/low 12 candles.*high 5 candles.*close 1 candle/);
 assert.equal(p.layers.length,0);
});
test('invalid combinations never partially move points',async()=>{
 const p=await page();
 for(const q of ['move point 1 to high 6 bars ago and point 2 to low 6 bars ago',
 'set anchor one to high 8 bars ago and anchor one to low 9 bars ago',
 'shift points 2 through 3 by 1 candle later','move point 1 to low 6 bars ago and point 2 to close']){
   assert.equal((await p.ask(q)).ok,false,q);
   assert.match(await p.ok('read the points'),/low 10 candles.*high 5 candles.*close 1 candle/);
 }
});
test('exact price search respects adjacent anchors and never rounds',async()=>{
 const p=await page();
 for(const price of ['125','129.00000000000001'])assert.match((await p.ask('move point 2 to high exactly '+price)).text,/No eligible/);
 assert.match(await p.ok('set anchor two to high exactly 129.00'),/high 6 candles ago at 129/);
});
test('resolve equal prices explicitly',async()=>{
 const p=await page({tie:true});
 const q='move point 2 to high exactly 129';
 assert.match((await p.ask(q)).text,/2 exact matches/);
 assert.match(await p.ok(q+' oldest match'),/high 8 candles/);
 assert.match(await p.ok(q+' newest match'),/high 6 candles/);
});
test('wrong confirmations and an unfinished edit block approval',async()=>{
 const p=await page();await p.ok(change);
 for(const wrong of ['panel 1','open 4','high 4','at 116']){
  const q=confirm.replace({'panel 1':'panel 2','open 4':'low 4','high 4':'high 3','at 116':'at 115'}[wrong],wrong);
  assert.match((await p.ask(q)).text,/Nothing drawn/);
 }
 await p.ok('move point two');
 assert.match((await p.ask(confirm)).text,/Finish/);
 assert.equal(p.layers.length,0);
});
test('stale confirmation token fails after undo and redo',async()=>{
 const p=await page();await p.ok(change);
 const old=p.plan(confirm);
 await p.ok('undo edit');await p.ok('redo edit');
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.equal(p.layers.length,0);
});
for(const [name,changeChart] of Object.entries({panel:p=>p.state.activeChart=1,timeout:p=>p.env.now=()=>31000,hidden:p=>p.cx.visible=()=>false,
 candle:p=>p.bars[11].low++,attachment:p=>p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[11].low++;}}))
 test('reject changed '+name,async()=>{
  const p=await page();await p.ok(change);changeChart(p);
  assert.equal((await p.ask(confirm)).ok,false);assert.equal(p.layers.length,0);
 });
test('tiny decimal prices match and read back without rounding or exponent notation',async()=>{
 const p=await page({small:true});
 await p.ok('set anchor two to low exactly 0.000000120');
 const receipt=await p.ok('read back the anchors');
 assert.match(receipt,/low 7 at 0\.00000012,/);
 await p.ok(receipt.match(/“(confirm line [^”]+)”/)[1]);
 assert.equal(p.layers.length,1);
});
