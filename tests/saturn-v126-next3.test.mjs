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
const conditions='explain composite conditions',compare='compare composite with RSI at least 20',apply='preview compared composite',changes='what changed in the composite';
const bad='mark EMA 2 crosses EMA 2 and RSI 2 above 110',fix='fix composite second period to 3',why='why did the composite fail?';
test('each eligible candle belongs to one of four condition outcomes',async()=>{
 const p=await preview();assert.match(await p.ok(conditions),/6 eligible completed bars.*EMA crosses 2, RSI passes 4, both on the same candle 1. EMA only 1, RSI only 3, neither 1/);
});
test('failed threshold evidence gives exact bar, input and shortfall',async()=>{
 const p=await preview();assert.match(await p.ok('why not composite bar 3'),/22:19:20 UTC.*close input 10.*EMA 2 = 10.79012346, EMA 3 = 11.125.*down cross, RSI 20 failed.*Distance 30 RSI points/);
});
test('qualifying RSI alone cannot create a cross',async()=>{
 const p=await preview();assert.match(await p.ok('inspect composite bar latest'),/22:21:20 UTC.*miss.*no EMA cross.*passed/);
 assert.equal((await p.ask('inspect composite bar 7')).ok,false);
});
test('direction rejection separated from RSI rejection',async()=>{
 const p=await preview();await p.ok('use down crosses');
 assert.match(await p.ok('explain composite candle 2 bars ago'),/up cross excluded by direction.*passed/);
});
test('incremental recovery retains each valid field and removes repaired errors',async()=>{
 const p=page();assert.equal((await p.ask(bad)).ok,false);assert.match(await p.ok(why),/Identical EMA periods.*threshold/);
 assert.equal((await p.ask(fix)).ok,false);assert.doesNotMatch(await p.ok(why),/Identical/);
 assert.match(await p.ok('fix composite threshold to 50'),/EMA 2.*EMA 3.*RSI 2 above 50.*1 match/);
 assert.equal(p.layers.length,0);await p.ok(approve);assert.equal(p.layers.length,1);
});
test('invalid input source corrected without retyping the rule',async()=>{
 const p=page();await p.ask(rule+' on unknown');assert.match(await p.ok('fix composite source to close'),/1 match/);
});
test('insufficient sample recovers with a shorter RSI period',async()=>{
 const p=page();await p.ask('mark EMA 2 crosses EMA 3 and RSI 14 above 50');
 assert.match(await p.ok(why),/Need 15 consecutive completed bars.*Found 9/);
 assert.match(await p.ok('fix composite RSI period to 2'),/RSI 2 above 50/);
});
test('discard failed edit retains existing preview',async()=>{
 const p=await preview();assert.equal((await p.ask('set first period to 3')).ok,false);
 await p.ok('discard composite correction');assert.match(await p.ok(matches),/EMA 2.*EMA 3.*1 match/);assert.equal((await p.ask(fix)).ok,false);
});
test('queued fix cannot undo newer repair',async()=>{
 const p=page();await p.ask(bad);const steps=p.plan(fix);await p.ask('fix composite threshold to 50');
 assert.equal((await tasks.run(steps,p.env)).ok,false);await p.ok(fix);
});
test('comparing an inclusive gate identifies newly accepted crossing without editing',async()=>{
 const p=await preview();const s=await p.ok(compare);
 assert.match(s,/Retained 1, added 1, removed 0.*\n.*22:19:20 UTC.*RSI 20 failed → match .*RSI 20 passed/);
 assert.match(await p.ok(matches),/above 50.*1 match/);assert.equal(p.layers.length,0);
});
test('longer warmup removes early coverage from both counts',async()=>{
 const p=await preview();assert.match(await p.ok('compare composite with RSI period 7'),/2 common eligible bars.*Excluded A 4, B 0/);
});
test('window change never counts clipped matches as removals',async()=>{
 const p=await preview();assert.match(await p.ok('compare composite with window 1'),/1 common eligible bars.*Excluded A 5, B 0.*removed 0/);
});
test('flat source reveals lost match and exact reason',async()=>{
 const p=await preview();assert.match(await p.ok('what if source is open'),/removed 1.*\n.*22:20:20 UTC.*→ miss • no EMA cross/);
});
test('explicit preview of comparison disarms old approval, change summary and undo retain original',async()=>{
 const p=await preview();const queued=p.plan(approve);await p.ok(compare);assert.match(await p.ok(apply),/2 matches/);
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal(p.layers.length,0);
 assert.match(await p.ok(changes),/Previous → current.*\n.*above 50.*\n.*at least 20.*\n.*added 1/);
 assert.match(await p.ok('undo composite edit'),/1 match/);
});
test('invalid or superseded alternative never silently applies an older comparison',async()=>{
 const p=await preview();await p.ok(compare);const steps=p.plan(apply);await p.ok('what if threshold is 55');
 assert.equal((await tasks.run(steps,p.env)).ok,false);
 assert.equal((await p.ask('compare composite with threshold 101')).ok,false);
 assert.equal((await p.ask(apply)).ok,false);
});
test('approved snapshot comparisons exclude future bars and prohibit retargeting',async()=>{
 const p=await preview();await p.ok(approve);const original=await p.ok(compare);
 p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});
 const later=await p.ok(compare);assert.equal(original.split('Read only')[0],later.split('Historical comparison')[0]);
 assert.equal((await p.ask(apply)).ok,false);assert.equal(p.layers.length,1);
});
test('current approved study can seed a separate comparison preview',async()=>{
 const p=await preview();await p.ok(approve);await p.ok(compare);await p.ok(apply);assert.equal(p.layers.length,1);
 await p.ok(approve);assert.equal(p.layers.length,2);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,1);
});
test('corrected input or expired conversation cannot reuse failed settings',async()=>{
 for(const change of [p=>p.bars[5].close++,p=>p.state.activeChart++,p=>p.env.now=()=>32000]){
 const p=page();await p.ask(bad);change(p);assert.equal((await p.ask(fix)).ok,false);assert.equal(p.layers.length,0);}
});
