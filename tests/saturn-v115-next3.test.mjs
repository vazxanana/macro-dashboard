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
const prices=[10,10,10,12,14,12,10,12,14,12,10,12,14,12,10,12,14];
async function study(){const p=page(prices);await p.ok('plot EMA 2 minus EMA 3');return p;}
test('preview discloses actual periods and separates optional signals',async()=>{
 const p=await study();assert.match(await p.ok('what are the periods'),/Periods 2 and 3.*15 plotted pairs.*No smoothed signal is drawn/);
});
test('first directional cross has original input, two closes and distance from snapshot end',async()=>{
 const p=await study();assert.match(await p.ok('first up cross'),/3 up crosses.*22:19:20 UTC.*spread -0.33487.*22:20:20 UTC.*close input 12.*spread 0.03420.*9 completed bars.*high 20/);
});
test('next and previous preserve directional filter without wrapping',async()=>{
 const p=await study();await p.ok('first up cross');assert.match(await p.ok('next cross'),/Cross .*22:24:20/);
 assert.match(await p.ok('previous cross'),/Cross .*22:20:20/);assert.equal((await p.ask('previous cross')).ok,false);
 assert.match(await p.ok('that candle'),/Cross .*22:20:20/);
});
test('date selects matching event and refuses non-event minute',async()=>{
 const p=await study();assert.match(await p.ok('cross at 2023-11-14 22:20 UTC'),/Cross .*22:20:20 UTC/);
 assert.equal((await p.ask('cross at 2023-11-14 22:21 UTC')).ok,false);
});
test('compares line changes and absolute width separately',async()=>{
 const p=await study();assert.match(await p.ok('which line is higher'),/1.6000003345 change.*1.2000732422 change.*above.*0.00014598259462 to 0.40007307493.*widening/);
});
test('EMA of spread signals report before and after residuals',async()=>{
 const p=await study();assert.match(await p.ok('signal period 2'),/6 crosses.*difference -0.160278.*22:28:20 UTC.*EMA 2 signal -0.0797128.*difference 0.0798588/);
 assert.match(await p.ok('signal periods'),/Inspecting EMA 2/);
});
test('signal direction changes can diverge from direct line order',async()=>{
 const p=await study();await p.ok('try 2 bar signal');assert.match(await p.ok('previous signal crossing'),/down .*22:26:20 UTC.*spread 0.000581.*difference -0.08054/);
 assert.match(await p.ok('latest raw cross'),/Direct line comparison.*up/);
});
test('matched periods count only changes inside common window',async()=>{
 const p=await study();assert.match(await p.ok('compare signal periods 2 and 4'),/12 matched closed readings.*22:18:20.*EMA 2 0.240144.*5 crosses.*EMA 4 0.119244.*5 crosses.*Same side 12/);
});
test('matched comparison highlights conflicting signal directions',async()=>{
 const p=await study();assert.match(await p.ok('compare signal periods 2 and 10'),/6 matched.*opposite [1-6]/);
});
test('flat readings stay separate from directional agreement and crossings',async()=>{
 const p=page(Array(17).fill(10));await p.ok(pair);assert.match(await p.ok('signal period 2'),/0 crosses.*difference 0/);
 assert.match(await p.ok('compare signal periods 2 and 4'),/Same side 0, opposite 0, equality involved 8/);
});
test('comparison respects shorter selected plot while retaining seed history',async()=>{
 const p=await study();await p.ok('show last 3 bars');assert.match(await p.ok('compare signal periods 2 and 4'),/3 matched closed readings.*22:27:20.*EMA 2 0.240144.*1 cross,.*EMA 4 0.119244.*1 cross,/);
});
test('rejects invented signal period and inadequate warm-up',async()=>{
 const p=await study();for(const q of ['first signal cross','signal period 1','signal period 15','compare signal periods 2 and 2'])assert.equal((await p.ask(q)).ok,false);
});
test('inspection and comparison preserve approval and original plotted events',async()=>{
 const p=await study();const step=p.plan(approve);await p.ok('signal period 2');await p.ok('compare signal periods 2 and 4');
 assert.ok((await tasks.run(step,p.env)).ok);assert.equal(paint(p).filter(o=>o[0]==='fillRect').length,6);
 assert.match(await p.ok('what changed there'),/Approved snapshot.*EMA 2 of spread/);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);assert.equal((await p.ask('what changed there')).ok,false);
});
test('edit resets selected evidence and stale queued question cannot migrate',async()=>{
 const p=await study();await p.ok('first up cross');const old=p.plan('why did it cross');await p.ok('change first to DEMA');
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.equal((await p.ask('why did it cross')).ok,false);
});
test('queued relative query refuses cursor drift',async()=>{
 const p=await study();await p.ok('first up cross');const old=p.plan('next cross');await p.ok('first down cross');assert.equal((await tasks.run(old,p.env)).ok,false);
});
test('approved fixed data survives append and rejects changed input or panel',async()=>{
 const p=await study();await p.ok(approve);p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});
 assert.doesNotMatch(await p.ok('latest line cross'),/999,/);
 p.state.activeChart++;assert.equal((await p.ask('signal periods')).ok,false);p.state.activeChart--;p.bars[6].close++;assert.equal((await p.ask('signal periods')).ok,false);
});
test('expired or cancelled preview cannot supply evidence',async()=>{
 const p=await study();p.env.now=()=>31001;assert.equal((await p.ask('first up cross')).ok,false);
 const a=await study();await a.ok('cancel overlay');assert.equal((await a.ask('first up cross')).ok,false);
});

test('equal intermediate close bridges opposite sides without inventing an event',async()=>{
 const p=page([10,10,10,16,11,8]);await p.ok('plot EMA 2 minus EMA 3');
 assert.match(await p.ok('first down cross'),/22:16:20 UTC.*22:18:20 UTC.*1 intervening equal reading/);
});
