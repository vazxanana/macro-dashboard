import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(command='draw fibonacci retracement over the last 20 candles'){
 const bars=Array.from({length:20},(_,i)=>({time:1700000000+i*60,open:100,close:101,high:110,low:90,
   ...({4:{low:80},10:{high:120},12:{low:85},14:{high:112},16:{high:115}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60,getVisibleRange:()=>({to:bars.at(-1).time})})},
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>200-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const paint=()=>{
   const ops=[],context={};for(const k of ['save','beginPath','moveTo','lineTo','fillText','stroke','restore'])context[k]=(...a)=>ops.push([k,...a]);
   layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
   return ops.filter(a=>a[0]==='moveTo');
 };
 await ok(command);assert.equal(layers.length,0);
 return {bars,layers,state,cx,env,ask,plan,ok,paint};
}
const pair='set fib anchors from low 7 bars ago to high 3 bars ago';
test('exact anchor readback, direction, prices, painted levels and undo',async()=>{
 const p=await page();
 assert.match(await p.ok('review fib anchors'),/A low 80.*15 bars ago.*B high 120.*9 bars ago/);
 assert.match(await p.ok(pair),/from 85 to 115 on panel 2/);
 assert.match(await p.ok('show fib levels'),/0% at 115.*50% at 100.*100% at 85/);
 await p.ok('reverse the swing');
 assert.equal(p.layers.length,0);
 for(const q of ['retracement from 85 to 115 on panel 2','extensions from 115 to 85 on panel 2','retracement from 115 to 85 on panel 1','retracement from 115 to 85.00000000000001 on panel 2']){
   assert.equal((await p.ask('confirm fib '+q)).ok,false);assert.equal(p.layers.length,0);
 }
 await p.ok('confirm fib retracement from 115 to 85.00 on panel 2');
 assert.equal(p.layers.length,1);
 const ops=p.paint();assert.equal(ops.length,7);
 assert.deepEqual(ops[0],['moveTo',12,115]);assert.deepEqual(ops[6],['moveTo',12,85]);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('move and shift a single anchor, undo, redo, branch and reset',async()=>{
 const p=await page();await p.ok(pair);
 assert.match(await p.ok('shift the second anchor 2 candles earlier'),/from 85 to 112/);
 assert.match(await p.ok('move first anchor to open 8 candles ago'),/from 100 to 112/);
 assert.match(await p.ok('undo fib edit'),/from 85 to 112/);
 assert.match(await p.ok('redo fib edit'),/from 100 to 112/);
 await p.ok('undo fib edit');await p.ok('high to low');
 assert.equal((await p.ask('redo fib edit')).ok,false);
 assert.match(await p.ok('reset fib anchors'),/from 80 to 120/);
 await p.ok('cancel fib preview');assert.equal((await p.ask('approve drawing')).ok,false);
});
test('extension geometry and scale use revised endpoints',async()=>{
 const p=await page();await p.ok(pair);await p.ok('switch to extensions');
 assert.match(await p.ok('show fib levels'),/200% at 145/);
 await p.ok('approve drawing');
 assert.equal(p.paint().length,4);assert.deepEqual(p.paint()[2],['moveTo',12,55]);
 assert.ok(p.layers[0].autoscaleInfo().priceRange.maxValue>145);
});
test('invalid edits keep the prior draft',async()=>{
 const p=await page('draw fibonacci extensions over 20 candles');await p.ok(pair);
 for(const q of ['move first anchor to open 3 bars ago','shift second anchor 5 bars later','move first anchor to high 20 bars ago','use from open 2 bars ago to open 3 bars ago'])
   assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('review fib anchors'),/extensions from 85 to 115/);
 await p.ok('switch to retracement');await p.ok('approve drawing');assert.equal(p.paint().length,7);
});
test('stale planned confirmation cannot approve later edits',async()=>{
 const p=await page();await p.ok(pair);
 const stale=p.plan('confirm fib retracement from 85 to 115 on panel 2');
 await p.ok('flip the fib');await p.ok('low to high');
 assert.equal((await tasks.run(stale,p.env)).ok,false);assert.equal(p.layers.length,0);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=1,expiry:p=>p.env.now=()=>31000,
 replay:p=>p.cx.replay=()=>true,candle:p=>p.bars[12].low++,attachment:p=>p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[12].low++;}}))
 test('reject changed '+name,async()=>{
  const p=await page();await p.ok(pair);change(p);
  assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 });
test('a live tick does not move fixed historical anchors',async()=>{
 const p=await page();await p.ok(pair);p.bars.at(-1).close++;
 await p.ok('confirm fib retracement from 85 to 115 on panel 2');assert.equal(p.layers.length,1);
});
test('a selected forming close must still match during attachment',async()=>{
 const p=await page();await p.ok(pair);
 assert.match(await p.ok('move end anchor to close 0 bars ago'),/forming candle/);
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-1).close++;};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('undo refuses to silently substitute a revised live anchor',async()=>{
 const p=await page();await p.ok(pair);await p.ok('move end anchor to close 0 bars ago');
 await p.ok(pair);p.bars.at(-1).close++;
 assert.equal((await p.ask('undo fib edit')).ok,false);
 assert.match(await p.ok('review fib anchors'),/from 85 to 115/);
});
