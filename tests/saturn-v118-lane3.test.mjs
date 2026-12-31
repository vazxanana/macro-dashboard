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
const pair='create a custom volatility envelope using EMA 3 plus or minus 1.5 times ATR 3 on close',approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
const compare='compare ATR envelope with moving average crosses',band='plot EMA 3 ± 0.6 ATR 3',ma='plot EMA 2 minus EMA 3';
const prices=[100,100,100,110,110,110,90,90,90,110,110,110,90,90,90,110,110];
async function ready(xs=prices,approvePair=true,formula=ma,channel=band){
 const p=study(xs);await p.ok(channel);await p.ok(approve);await p.ok(formula);if(approvePair)await p.ok(approve);return p;
}
const lag='band breaks within 4 bars after each moving average cross',mark='mark that joint event';
async function selected(...args){const p=await ready(...args);await p.ok(compare);return p;}
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}
function labels(p){return paint(p).filter(o=>o[0]==='fillText').map(o=>o[1]);}
test('selected coincidence reads back exact UTC, first average and break close before approval',async()=>{
 const p=await selected();assert.match(await p.ok('mark that coincidence'),/agreement.*MA up at .*22:28:20 UTC, 103.5714344.*ATR upper at .*22:28:20 UTC, 110.*second 101.112.*beyond 107.684/);assert.equal(p.layers.length,2);
});
test('paired points have same time and separate prices and undo leaves both studies',async()=>{
 const p=await selected(),original=p.layers.slice();await p.ok(mark);await p.ok(approve);
 const pts=paint(p).filter(o=>o[0]==='moveTo');assert.deepEqual(pts.map(o=>o[1]),[15,15]);assert.ok(Math.abs(pts[0][2]-96.428565604)<1e-8);assert.equal(pts[1][2],90);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,original);
});
test('conflict preserves opposing directions and rejects an agreement label',async()=>{
 const p=await selected(prices,true,'plot EMA 3 minus EMA 2');await p.ok('first conflict');assert.equal((await p.ask('mark agreement')).ok,false);
 await p.ok('mark conflict');await p.ok(approve);assert.deepEqual(labels(p),['MA up','ATR lower']);
});
test('explicit UTC selection marks earlier event rather than latest',async()=>{
 const p=await selected();await p.ok('inspect at 2023-11-14 22:19 UTC');await p.ok('mark that');await p.ok(approve);assert.deepEqual(paint(p).filter(o=>o[0]==='moveTo').map(o=>o[1]),[6,6]);
});
test('ordered match uses two dated endpoints',async()=>{
 const p=await ready();await p.ok(lag);await p.ok('first lag match');assert.match(await p.ok('mark ordered pair'),/cross then break after 3 bars.*MA down at .*22:19:20.*ATR upper at .*22:22:20/);
 await p.ok(approve);assert.deepEqual(paint(p).filter(o=>o[0]==='moveTo').map(o=>o[1]),[6,9]);
});
test('reversed lag order pins the break first',async()=>{
 const p=await ready();await p.ok(lag);await p.ok('reverse order');await p.ok('mark lag match');await p.ok(approve);assert.deepEqual(labels(p),['ATR lower','MA up']);
});
test('ordered preview narrows to selected endpoint and invalidates queued approval',async()=>{
 const p=await ready();await p.ok(lag);await p.ok(mark);const old=p.plan(approve);await p.ok('start only');await p.ok('end only');
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);assert.deepEqual(labels(p),['ATR upper']);
});
test('independent role revision and restoration',async()=>{
 const p=await selected();await p.ok(mark);assert.doesNotMatch(await p.ok('cross only'),/ATR upper at/);assert.doesNotMatch(await p.ok('break only'),/MA up at/);
 await p.ok('both events');await p.ok(approve);assert.deepEqual(labels(p),['MA up','ATR upper']);
});
test('observed reentry adds third point and one undo removes the group',async()=>{
 const p=await selected();await p.ok(mark);assert.match(await p.ok('include return'),/Reentry at .*22:29:20 UTC, 110/);
 await p.ok(approve);assert.deepEqual(labels(p),['MA up','ATR upper','Reentry']);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,2);
});
test('opposite close is a reversal and cannot be a return',async()=>{
 const p=await selected([100,100,100,110,90,110],true,ma,'plot EMA 3 ± 0.3 ATR 3');await p.ok('first agreement');assert.equal((await p.ask('mark return')).ok,false);
 await p.ok('mark reversal');await p.ok(approve);assert.deepEqual(labels(p),['MA down','ATR lower','Opposite break']);
});
test('unfinished excursion has no invented return or reversal',async()=>{
 const p=await selected(prices.slice(0,-1));await p.ok(mark);for(const q of ['include reentry','add reversal'])assert.equal((await p.ask(q)).ok,false);
 await p.ok(approve);assert.equal(labels(p).length,2);
});
test('single-study event refuses fabricated coincidence',async()=>{
 const p=await selected();await p.ok('first break only');assert.equal((await p.ask('mark both events')).ok,false);await p.ok(mark);await p.ok(approve);assert.deepEqual(labels(p),['ATR upper']);
});
test('incomplete and missed windows cannot be marked as a pair',async()=>{
 const p=await ready();await p.ok(lag);await p.ok('within 2 bars');
 for(const q of ['latest unresolved','first miss']){await p.ok(q);assert.equal((await p.ask(mark)).ok,false);}assert.equal(p.layers.length,2);
});
test('cancel leaves no queued chart change',async()=>{
 const p=await selected();await p.ok(mark);await p.ok('cancel joint annotation');assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);
});
test('duplicate points refused even for subset',async()=>{
 const p=await selected();await p.ok(mark);await p.ok(approve);assert.match((await p.ask('mark cross only')).text,/already annotated/);assert.equal(p.layers.length,3);
});
test('pending average approval protected',async()=>{
 const p=await selected(prices,false);const old=p.plan(approve);assert.equal((await p.ask(mark)).ok,false);assert.ok((await tasks.run(old,p.env)).ok);
});
test('queued mark cannot migrate to new event',async()=>{
 const p=await selected();const queued=p.plan(mark);await p.ok('first agreement');assert.equal((await tasks.run(queued,p.env)).ok,false);
});
test('review checks sample, panel, expiry, replay and newly closed candle',async()=>{
 for(const change of [p=>p.bars[7].high++,p=>p.state.activeChart++,p=>p.env.now=()=>31000,p=>p.cx.replay=()=>true,p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60})]){
 const p=await selected();await p.ok(mark);change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);}
});
test('correction during chart attachment rolls back',async()=>{
 const p=await selected();await p.ok(mark);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[5].high++};assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);
});
test('fixed annotation survives appended bars but disappears with corrected evidence',async()=>{
 const p=await selected();await p.ok(mark);await p.ok(approve);p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});assert.equal(labels(p).length,2);p.bars[4].low--;assert.equal(labels(p).length,0);
});
