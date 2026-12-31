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
test('nested EMA arithmetic and aligned warmup exclude forming price',async()=>{
 const p=page();assert.match(await p.ok(pair),/9 closed candles, 6 warm-up bars, 3 plotted pairs.*first 13.764060357, second 13.735243056, spread 0.028817301097/);assert.equal(p.layers.length,0);
});
test('raw EMA difference requires no signal',async()=>{
 const p=page();assert.match(await p.ok('build a spread between EMA 2 and EMA 3 on close'),/EMA 2 minus EMA 3.*2 warm-up bars, 7 plotted pairs/);
});
test('expanded names support equal-period comparison with distinct methods',async()=>{
 const p=page();assert.match(await p.ok('compare 2-period double EMA and 2-period triple exponential moving average'),/DEMA 2 minus TEMA 2/);
});
test('explanation gives smoothing stages without invalidating approval',async()=>{
 const p=page();await p.ok(pair);const step=p.plan(approve);assert.match(await p.ok('explain calculation'),/2×E1 − E2.*3×E1 − 3×E2 \+ E3.*first full mean/);assert.ok((await tasks.run(step,p.env)).ok);
});
test('prior side and confirming bar are timestamped',async()=>{
 const p=page();await p.ok(pair);assert.match(await p.ok('show latest cross'),/Latest up.*22:19:20 UTC.*spread -0.29218.*Cross .*22:20:20 UTC.*spread 0.01116/);
});
test('render lines and confirming first average atomically then undo',async()=>{
 const p=page();await p.ok(pair);await p.ok(approve);const ops=paint(p);
 assert.equal(ops.filter(o=>o[0]==='stroke').length,2);const mark=ops.find(o=>o[0]==='fillRect');assert.equal(mark[1]+3,7);assert.ok(Math.abs(200-mark[2]-3-11.689986283)<1e-8);
 assert.equal(ops.find(o=>o[0]==='fillText')[1],'up');await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('switch method or period and undo independently',async()=>{
 const p=page();await p.ok(pair);assert.match(await p.ok('change second to EMA'),/minus EMA 3/);
 assert.match(await p.ok('set first period to 3'),/DEMA 3 minus EMA 3/);assert.match(await p.ok('undo overlay edit'),/DEMA 2 minus EMA 3/);assert.match(await p.ok('undo overlay edit'),/minus TEMA 3/);
});
test('source revision cancels obsolete approval and recomputes constant open',async()=>{
 const p=page();await p.ok(pair);const old=p.plan(approve);assert.match(await p.ok('change source to open'),/first 10, second 10, spread 0 price units. 0 crosses/);
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);assert.equal(paint(p).some(o=>o[0]==='fillRect'),false);
});
test('direction filter excludes opposite cross and lines-only mode is explicit',async()=>{
 const p=page();await p.ok(pair);assert.match(await p.ok('mark down crosses only'),/0 down crosses/);assert.match(await p.ok('show no crossings'),/Lines only/);await p.ok(approve);assert.equal(paint(p).some(o=>o[0]==='fillText'),false);
});
test('shorter plot preserves warmup and previous crossing evidence',async()=>{
 const p=page();await p.ok(pair);assert.match(await p.ok('plot last 2 completed bars'),/2 plotted pairs.*1 cross/);await p.ok(approve);assert.equal(paint(p).find(o=>o[0]==='moveTo')[1],7);
});
test('refuses invalid calculation and duplicate legs without replacing preview',async()=>{
 const p=page();await p.ok(pair);for(const q of ['set first to 1','set second to DEMA 2','use close + eval(1)','show last 4 bars'])assert.equal((await p.ask(q)).ok,false);await p.ok(approve);
});
test('missing candles require a new consecutive seed',async()=>{
 const p=page();p.bars.splice(3,1);assert.match((await p.ask(pair)).text,/Need 8 consecutive completed bars. Found 5/);
});
test('insufficient history and excessive cascade are explicit',async()=>{
 const p=page();assert.match((await p.ask('plot TEMA 300 vs DEMA 2')).text,/more than 600/);assert.match((await p.ask('plot TEMA 4 vs EMA 2')).text,/Need 11/);
});
test('preview can be cancelled without touching layers',async()=>{
 const p=page();await p.ok(pair);await p.ok('cancel overlay');assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('changed panel or corrected close refuses queued approval',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>p.bars[5].close++]){
 const p=page();await p.ok(pair);const step=p.plan(approve);change(p);assert.equal((await tasks.run(step,p.env)).ok,false);assert.equal(p.layers.length,0);}
});
test('attachment-time correction rolls back',async()=>{
 const p=page();await p.ok(pair);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[7].close++};assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('fixed overlay survives append and suppresses revised history',async()=>{
 const p=page();await p.ok(pair);await p.ok(approve);p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});assert.ok(paint(p).some(o=>o[0]==='stroke'));p.bars[1].close++;assert.ok(!paint(p).some(o=>o[0]==='stroke'));
});
test('duplicate overlay blocked and EMA signal workflow retained',async()=>{
 const p=page();await p.ok(pair);await p.ok(approve);assert.match((await p.ask(pair)).text,/already present/);assert.match(await p.ok('preview EMA 2 minus EMA 3 on close with EMA 2 signal'),/Read-only preview.*EMA 2 signal/);
});
test('described calculation and line reversal invert sign and crossing direction',async()=>{
 const p=page();assert.match(await p.ok('create a custom indicator that compares DEMA 2 and TEMA 3 on close and marks exact crosses'),/Latest up/);
 assert.match(await p.ok('swap the lines'),/TEMA 3 minus DEMA 2.*spread -0.028817301097.*Latest down/);
 await p.ok(approve);assert.equal(paint(p).find(o=>o[0]==='fillText')[1],'down');
});
test('full exponential name and typical input are typed aliases',async()=>{
 const p=page();assert.match(await p.ok('plot the difference between exponential moving average 2 and EMA 3 on typical price'),/EMA 2 minus EMA 3 on hlc3/);
});
