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
const pair='create a custom DEMA 2 vs TEMA 3 on close and mark exact crosses',approve='approve drawing';
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}
const rule='mark EMA 2 crosses EMA 3 and RSI 2 above 50';
const matches='show composite matches',rejected='show composite rejections';
async function preview(q=rule){const p=page();p.text=await p.ok(q);return p;}
test('same candle AND filters down cross without drawing',async()=>{
 const p=await preview();assert.match(p.text,/1 match, 1 filtered by RSI.*\n#1 .*22:20:20 UTC • up • close 12, RSI 61.29032258/);
 assert.doesNotMatch(p.text,/latest gap/);assert.equal(p.layers.length,0);
});
test('rejected crossing carries exact input and Wilder reading',async()=>{
 const p=await preview();assert.match(await p.ok(rejected),/22:19:20 UTC • down • close 10, RSI 20/);
});
test('evidence includes EMA pair and previous non-equal ordering',async()=>{
 const p=await preview();assert.match(await p.ok('explain composite match 1'),/11.59670782 vs 11.5625.*-0.3348765432.*22:19:20 UTC/);
});
test('RSI first, directional gate, parentheses and inclusive threshold',async()=>{
 const p=await preview('create a custom indicator when RSI(2) <= 20 and EMA(2) crosses below EMA(3)');
 assert.match(p.text,/1 match, 0 filtered.*\n.*down.*RSI 20/);
});
test('strict equality rejects with editable empty result',async()=>{
 const p=await preview('mark EMA 2 crosses below EMA 3 and RSI 2 below 20');assert.match(p.text,/0 matches/);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
 assert.match(await p.ok('use RSI at most 20'),/1 match/);await p.ok(approve);
});
test('changing direction invalidates older approval and undo restores rule',async()=>{
 const p=await preview();const queued=p.plan(approve);
 assert.match(await p.ok('use down crosses'),/0 matches, 1 filtered/);assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.match(await p.ok('undo composite edit'),/1 match, 1 filtered/);await p.ok(approve);
});
test('shared price source recalculates both inputs and flat readings never invent crosses',async()=>{
 const p=await preview();assert.match(await p.ok('set source to open'),/on open.*0 matches, 0 filtered/);
 assert.match(await p.ok('change source to close'),/1 match/);
});
test('period changes adjust joint warmup and keep earlier valid settings',async()=>{
 const p=await preview();assert.match(await p.ok('set RSI period to 5'),/RSI 5.*last 4 eligible bars/);
 assert.equal((await p.ask('set first period to 3')).ok,false);assert.match(await p.ok('review composite rule'),/RSI 5/);
 assert.match(await p.ok('set second period to 4'),/EMA 4 AND Wilder RSI 5/);
});
test('limited window uses prior ordering without leaking earlier hits',async()=>{
 const p=await preview('mark EMA2 crosses EMA3 and RSI2 above 50 over last 2 bars');
 assert.match(p.text,/last 2 eligible bars.*1 match, 0 filtered/);assert.match(await p.ok('use last 1 bars'),/0 matches/);
 assert.equal((await p.ask('use last 8 bars')).ok,false);
});
test('approval renders both lines and only matching marker at candle close, undo removes it',async()=>{
 const p=await preview();await p.ok(approve);assert.equal(p.layers.length,1);
 const ops=paint(p);assert.equal(ops.filter(o=>o[0]==='moveTo').length,2);
 assert.deepEqual(ops.filter(o=>o[0]==='fillRect'),[['fillRect',4,185,6,6]]);
 assert.deepEqual(ops.filter(o=>o[0]==='fillText'),[['fillText','up RSI 61.29',12,183]]);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('approved readback stays frozen across appended bars and rejects corrections',async()=>{
 const p=await preview();await p.ok(approve);const q='show approved composite matches';
 p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});assert.match(await p.ok(q),/22:20:20 UTC/);
 p.bars[5].close++;assert.equal((await p.ask(q)).ok,false);assert.deepEqual(paint(p).map(o=>o[0]),['save','beginPath','restore']);
});
test('duplicate approved formula blocked',async()=>{
 const p=await preview();await p.ok(approve);assert.match((await p.ask(rule)).text,/duplicate/);assert.equal(p.layers.length,1);
});
test('gap reseeds only the consecutive suffix',async()=>{
 const p=page();for(const b of p.bars.slice(3))b.time+=60;
 assert.match(await p.ok(rule),/6 completed inputs after the latest gap/);
});
test('insufficient RSI history refuses extrapolation',async()=>{
 const p=page();assert.match((await p.ask('mark EMA 2 crosses above EMA 3 and RSI above 60')).text,/Need 15 consecutive completed bars.*Found 9/);
});
test('malformed formula and unsafe fields never attach',async()=>{
 for(const q of [rule+' and run script',rule.replace('50','101'),rule.replace('RSI 2','RSI 1'),rule+' on mystery']){
 const p=page();assert.equal((await p.ask(q)).ok,false);assert.equal(p.layers.length,0);}
});
test('sample, panel, replay and expiration guard approval',async()=>{
 for(const change of [p=>p.bars[6].close++,p=>p.state.activeChart++,p=>p.cx.replay=()=>true,p=>p.env.now=()=>32000]){
 const p=await preview();change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('cancel disarms queued approval',async()=>{
 const p=await preview(),queued=p.plan(approve);await p.ok('cancel composite');assert.equal((await tasks.run(queued,p.env)).ok,false);
});
test('attachment race rolls back new layer',async()=>{
 const p=await preview();p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[5].close++;};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('paged inspection reaches matches beyond initial six',async()=>{
 const p=page(Array.from({length:22},(_,i)=>i%2?14:10));await p.ok('mark EMA 2 crosses EMA 3 and RSI 2 at least 0');
 assert.match(await p.ok('show composite matches page 2'),/#7 .*UTC/);
 assert.match(await p.ok('inspect composite match 7'),/#7 .*EMA values/);
});
test('spoken number-first EMAs and RSI gate',async()=>{
 const p=await preview('show me where the 2 EMA crosses over the 3 EMA and the RSI 2 is greater than 50');
 assert.match(p.text,/crosses up.*1 match, 0 filtered/);
});
