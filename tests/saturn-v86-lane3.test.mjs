import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw two support levels and 2 resistance levels over the last 40 completed candles';
function page(){
 const bars=Array.from({length:41},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:92},6:{high:108},9:{low:96},12:{high:104},15:{low:94},18:{high:106},21:{low:92},24:{high:108},
     27:{low:90},30:{high:110},38:{high:102,low:98},40:{low:1,high:999,close:900}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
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
 return {bars,layers,state,cx,env,ask,plan,ok,paint};
}
test('real pivot prices and coordinates, no forming or unconfirmed extremes',async()=>{
 const p=page();assert.match(await p.ok(command),/close 100.*support 1 at 96, support 2 at 94, resistance 1 at 104, resistance 2 at 106/);
 assert.equal(p.layers.length,0);
 await p.ok('approve drawing');
 assert.deepEqual(p.paint(),[['moveTo',9,104],['moveTo',15,106],['moveTo',12,96],['moveTo',18,94]]);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('deduplicate exact pivots and explain confirmation',async()=>{
 const p=page();await p.ok('mark the most repeated 1 support and 1 resistance over 40 bars');
 assert.match(await p.ok('review levels'),/support 3 at 92, resistance 3 at 108/);
 assert.match(await p.ok('show level choices'),/support \(4\).*3 at 92 ×2/);
 assert.match(await p.ok('explain support 3'),/2 exact pivots.*confirmed/);
 await p.ok('use most recent levels');assert.match(await p.ok('review levels'),/support 4 at 90, resistance 4 at 110/);
 await p.ok('use nearest levels');assert.match(await p.ok('review levels'),/support 1 at 96, resistance 1 at 104/);
});
test('replace, remove, isolate and re-add independently, then exact confirmation',async()=>{
 const p=page();await p.ok(command);
 await p.ok('replace support 1 with 3');await p.ok('remove support 2');await p.ok('support only');await p.ok('add resistance 4');
 const approve='confirm levels on panel 2 support 3 at 92, resistance 4 at 110';
 assert.ok((await p.ok('review levels')).includes(approve));
 for(const q of [approve.replace('panel 2','panel 1'),approve.replace('92','93'),approve.split(',')[0]])assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.layers.length,0);await p.ok(approve);
 assert.deepEqual(p.paint(),[['moveTo',3,108],['moveTo',30,90]]);
});
test('one sided request, window rerank, undo, redo and cancellation',async()=>{
 const p=page();await p.ok('plot 1 resistance level over 40 candles');
 assert.match(await p.ok('use 20 candles'),/resistance 1 at 108/);
 assert.match(await p.ok('undo level edit'),/resistance 1 at 104/);
 assert.match(await p.ok('redo level edit'),/resistance 1 at 108/);
 await p.ok('cancel level preview');assert.equal((await p.ask('approve drawing')).ok,false);
});
test('invalid selections leave the exact previous preview intact',async()=>{
 const p=page();await p.ok(command);await p.ok('keep only support 1');
 for(const q of ['add support 1','remove support 1','replace support 1 with 9','use 99 candles']){
  assert.equal((await p.ask(q)).ok,false,q);
  assert.match(await p.ok('review levels'),/panel 2 support 1 at 96”/);
 }
});
test('no silent partial results or manufactured levels',async()=>{
 const p=page();assert.match((await p.ask('draw 5 support levels over 40 candles')).text,/Found 4 support/);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('earlier replies expire on revision while a live tick is harmless',async()=>{
 const p=page();await p.ok(command);const old=p.plan('remove support 1');
 await p.ok('remove resistance 2');assert.equal((await tasks.run(old,p.env)).ok,false);
 p.bars.at(-1).close=800;await p.ok('approve drawing');assert.equal(p.paint().length,3);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=1,timeout:p=>p.env.now=()=>31000,hidden:p=>p.cx.visible=()=>false,
 candle:p=>p.bars[9].low++,attachment:p=>p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[9].low++;}}))
 test('reject changed '+name,async()=>{
  const p=page();await p.ok(command);change(p);
  assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 });
test('price choices use exact pivot equality and never round to another level',async()=>{
 const p=page();await p.ok(command);
 await p.ok('remove support at 96.00');
 assert.equal((await p.ask('add support at 92.000000000000001')).ok,false);
 await p.ok('add support at 92');
 await p.ok('keep only resistance at 106');
 const result=await p.ok('approve drawing');
 assert.doesNotMatch(result,/confirm levels on panel/);
 assert.deepEqual(p.paint(),[['moveTo',18,94]]);
});
test('all ten levels can be read back and confirmed together',async()=>{
 const p=page();p.bars[33].low=88;p.bars[36].high=112;
 await p.ok('draw 5 support and 5 resistance levels over 40 bars');
 const phrase=(await p.ok('review levels')).match(/“(confirm levels [^”]+)”/)[1];
 assert.ok(phrase.length>200);await p.ok(phrase);assert.equal(p.paint().length,10);
});
