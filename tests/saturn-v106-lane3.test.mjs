import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='preview a custom SMA 2 minus SMA 3 on close with SMA 2 signal';
const marks='mark spread signal crossings';
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
async function preview(prices){const p=page(prices);await p.ok(cmd);return p;}
test('signed spread and signal are separate from raw average crossover',async()=>{
 const p=page();assert.match(await p.ok(cmd),/panel 2 .*SMA 2 minus SMA 3 on close .*price units .*SMA 2 signal.*9 completed bars, 6 paired readings.*fast 13, slow 12, spread 1, signal 0.3333333333, histogram 0.6666666667/);
 assert.equal(p.layers.length,0);
});
test('mixed methods, period-first syntax and composite input',async()=>{
 const p=page();assert.match(await p.ok('build a spread between 2-period EMA and 4-period WMA on typical price with a 3-period EMA signal line'),/EMA 2 minus WMA 4 on hlc3 .*EMA 3 signal.*4 paired readings.*input 13/);
});
test('normalization is applied per candle before smoothing',async()=>{
 const p=await preview();
 assert.match(await p.ok('show spread in percent'),/percent relative to the slow average.*spread 8.333333333, signal 2.696078431/);
 assert.match(await p.ok('use bps'),/basis points .*spread 833.3333333, signal 269.6078431/);
});
test('weighted signal emphasizes current spread and undo restores settings',async()=>{
 const p=await preview();
 assert.match(await p.ok('change signal to WMA 2'),/signal 0.5555555556/);
 await p.ok('change slow average to EMA 4');
 assert.match(await p.ok('undo spread edit'),/SMA 3.*WMA 2 signal/);
 assert.match(await p.ok('undo spread edit'),/SMA 2 signal/);
});
test('latest upward signal crossing occurs while spread remains negative',async()=>{
 const p=await preview();
 assert.match(await p.ok('show spread signal crossings'),/2 signal crossings.*Latest up.*Before .*spread -1,.*Cross .*spread -0.3333333333/);
});
test('direction and trailing window are applied only to events',async()=>{
 const p=await preview();
 assert.match(await p.ok('show down spread crossings over last 4 bars'),/1 down.*Latest down/);
 assert.match(await p.ok('show down spread crossings over last 3 bars'),/0 down/);
 assert.equal((await p.ask('show spread crossings over last 9 bars')).ok,false);
});
test('flat input never invents a crossing or marker',async()=>{
 const p=await preview();assert.match(await p.ok('set spread source to open'),/spread 0, signal 0, histogram 0/);
 assert.equal((await p.ask(marks)).ok,false);assert.equal((await p.ask('approve drawing')).ok,false);
});
test('invalid sources, periods and expressions cannot change current recipe',async()=>{
 const p=await preview();
 for(const q of ['change fast to 3','set slow period to 301','change signal to 1','set spread source to eval(1)'])
  assert.equal((await p.ask(q)).ok,false,q);
 assert.match(await p.ok('review spread settings'),/SMA 2 minus SMA 3 on close/);
});
test('gap restarts warmup and discards prior crossings',async()=>{
 const p=page();for(const b of p.bars.slice(4))b.time+=60;
 assert.match(await p.ok(cmd),/5 completed bars since the latest time gap, 2 paired readings/);
 assert.match(await p.ok('show spread crossings'),/0 signal crossings/);
});
test('warmup and malformed candles reject unavailable numbers',async()=>{
 const p=page([10,12,11]);assert.match((await p.ask(cmd)).text,/Need 4 consecutive/);
 const other=page();other.bars[1].high=0;assert.equal((await other.ask(cmd)).ok,false);
});
test('forming price edits ignored, completed revision needs explicit refresh',async()=>{
 const p=await preview();p.bars.at(-1).close=555;
 assert.match(await p.ok('show spread inputs'),/input 14/);
 p.bars.at(-2).close=13;assert.equal((await p.ask(marks)).ok,false);
 assert.match(await p.ok('refresh spread study'),/input 13/);
});
test('approved markers use the crossing candle close and undo removes them',async()=>{
 const p=await preview();assert.match(await p.ok(marks),/Marker preview only/);assert.equal(p.layers.length,0);
 await p.ok('approve drawing');assert.equal(p.layers.length,1);
 const ops=[],context={save(){},restore(){},beginPath(){},fillText(...a){ops.push(a)}};
 p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 assert.deepEqual(ops,[['▼',5,183],['▲',7,202]]);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('cancellation invalidates queued approval for a later filter',async()=>{
 const p=await preview();await p.ok(marks);const old=p.plan('approve drawing');await p.ok('cancel spread markers');
 await p.ok('mark up spread crossings');
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.equal(p.layers.length,0);
});
test('switched panel, hidden chart, expiry and candle revision block approval',async()=>{
 for(const change of [p=>p.state.activeChart=1,p=>p.cx.visible=()=>false,p=>p.env.now=()=>31000,p=>p.bars[3].high++]){
 const p=await preview();await p.ok(marks);change(p);assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
 }
});
test('synchronous chart change during attachment rolls back markers',async()=>{
 const p=await preview();await p.ok(marks);
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[4].close=13};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});

test('unsupported formula cannot become a different chart command',async()=>{
 const p=page();assert.equal((await p.ask('build a spread between SMA 2 and evaluate(3) with EMA 2 signal')).ok,false);
 assert.equal(p.layers.length,0);
});
test('read-only analysis preserves an unrelated drawing preview',async()=>{
 const p=page();await p.ok('draw a 3-period closed channel');await p.ok(cmd);
 assert.equal((await p.ask(marks)).ok,false);await p.ok('approve drawing');
 assert.equal(p.layers.length,1);
});
