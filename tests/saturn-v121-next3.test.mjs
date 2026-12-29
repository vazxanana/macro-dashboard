import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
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
const approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
const band='plot EMA 3 ± 0.6 ATR 3',ma='plot EMA 2 minus EMA 3';
const prices=[100,100,100,110,110,110,90,90,90,110,110,110,90,90,90,110,110];
const rule='create a custom joint indicator for agreements';
function append(p,close){
 const b=p.bars.at(-1);Object.assign(b,{close,open:close,high:close+1,low:close-1});p.bars.push({...b,time:b.time+60,high:999,close:999});
}
const demand='mark demand from that joint marker',supply='preview supply at the selected marker';
async function zone(xs=prices.slice(0,12),choose='first up joint marker',change=()=>{}){
 const p=study(xs);p.bars[5].open=109.5;p.bars[8].open=90.5;change(p);
 for(const q of [band,approve,ma,approve,rule,approve,choose])await p.ok(q);
 return p;
}
function add(p,open,high,low,close){append(p,close);Object.assign(p.bars.at(-2),{open,high,low,close});}
const compare='compare visible marker zones';
async function both(xs=prices.slice(0,12),change=()=>{}){
 const p=await zone(xs,'first down joint marker',change);
 for(const q of [supply,approve,'first up joint marker',demand,approve])await p.ok(q);
 return p;
}
async function two(low){
 const p=await zone(prices,'first up joint marker',p=>Object.assign(p.bars[14],{open:90.75,low,close:90.5}));
 for(const q of [demand,approve,'latest up joint marker',demand,approve])await p.ok(q);
 return p;
}
test('age and freshness from distinct marker timestamps',async()=>{
 const p=await both();const s=await p.ok(compare);
 assert.match(s,/#1 supply • revisited over 5 completed bars/);assert.match(s,/#2 demand • untouched over 2 completed bars/);
 assert.match(await p.ok('which zone is fresher?'),/#2 demand is newer/);
});
test('distance uses latest completed close and nearest edge, not forming price',async()=>{
 const p=await both();await p.ok(compare);p.bars.at(-1).close=89;
 assert.match(await p.ok('which one is closer?'),/close 110 at .*22:24:20 UTC.*0 price units inside.*19.5 price units above 90.5.*supply is closer/);
});
test('distance ties are explicit and gap is independent',async()=>{
 const p=await both();append(p,100);assert.match(await p.ok(compare),/Equal distance/);
 assert.match(await p.ok('do they overlap?'),/Separated by 19/);
});
test('intersecting zones report exact common interval and width',async()=>{
 const p=await two(90);assert.match(await p.ok(compare),/Overlap 90 to 90.5 • width 0.5/);
 assert.equal((await p.ask('show latest retest for demand')).ok,false);
});
test('edge-only overlap has no positive width',async()=>{
 const p=await two(90.5);assert.match(await p.ok(compare),/Shared edge only at 90.5/);
});
test('shared history excludes a visit underway at the second marker',async()=>{
 const p=await both();assert.match(await p.ok(compare),/Shared 2 completed bars.*#1 supply 0, #2 demand 0/);
 assert.match(await p.ok('show first retest for zone 1'),/22:22:20 UTC • open 110, high 111, low 109, close 110.*inside/);
 assert.match(await p.ok('show first shared retest for supply'),/0 observed visits in shared history/);
});
test('order compares new visits only and clusters contacts',async()=>{
 const p=await both();for(const c of [90,90,100,110,90])append(p,c);
 await p.ok(compare);assert.match(await p.ok('which zone was retested first?'),/#1 supply 1 .*#2 demand 2 .*#2 demand retested first/);
 assert.match(await p.ok('which one had more retests?'),/#2 demand had 1 more/);
 assert.match(await p.ok('show second retest for demand'),/visit 2 at .*22:29:20 UTC/);
 assert.match(await p.ok('show latest shared retest for zone 1'),/shared visit 1 at .*22:28:20 UTC/);
});
test('one bar can retest both without a known order',async()=>{
 const p=await both();append(p,100);add(p,100,112,88,100);
 assert.match(await p.ok(compare),/Same candle. Intrabar order unknown/);
 assert.match(await p.ok('show latest retest for demand'),/closed outside.*both edges exceeded, intrabar order unknown/);
});
test('invalidation clips both shared samples and excludes invalid side from proximity',async()=>{
 const p=await both();append(p,88);append(p,110);append(p,90);
 const s=await p.ok(compare);assert.match(s,/invalidated at .*22:25:20 UTC by close 88 beyond 89/);
 assert.match(s,/Only #1 supply remains valid/);assert.match(s,/Shared 3 completed bars.*22:25:20 UTC.*#1 supply 0/);
 assert.match(await p.ok('show latest retest for zone 2'),/invalidating close/);
});
test('zero bars after latest marker leave freshness unknown',async()=>{
 const p=await both(prices.slice(0,10));const s=await p.ok(compare);
 assert.match(s,/freshness unknown/);assert.match(s,/No shared completed bars/);
});
test('three visible zones require distinct explicit numbers',async()=>{
 const p=await both(prices,p=>p.bars[14].open=90.75);
 for(const q of ['latest up joint marker',demand,approve])await p.ok(q);
 assert.match((await p.ask(compare)).text,/#3 demand/);
 assert.equal((await p.ask('compare marker zones 2 and 2')).ok,false);
 assert.match(await p.ok('compare marker zones 3 and 1'),/^#3 demand.*\n#1 supply/);
});
test('hidden and deleted drawings cannot back follow-ups',async()=>{
 const p=await both();await p.ok(compare);await p.ok('isolate drawing 1');
 assert.equal((await p.ask('show distances')).ok,false);assert.equal((await p.ask(compare)).ok,false);
 await p.ok('show all my drawings');await p.ok(compare);await p.ok('undo Saturn drawing');
 assert.equal((await p.ask('show distances')).ok,false);
});
test('panel and history changes invalidate answers and queued commands',async()=>{
 const p=await both();await p.ok(compare);p.state.activeChart=1;assert.equal((await p.ask('show distances')).ok,false);
 p.state.activeChart=2;const steps=p.plan(compare);append(p,90);assert.equal((await tasks.run(steps,p.env)).ok,false);
 assert.equal((await p.ask('show distances')).ok,false);assert.match(await p.ok(compare),/demand is closer/);
 p.bars[8].open=90.4;assert.equal((await p.ask(compare)).ok,false);
});
test('incomplete timeline blocks both sides',async()=>{
 const p=await both();append(p,90);p.bars.at(-1).time+=60;append(p,100);
 assert.equal((await p.ask(compare)).ok,false);
});
test('comparison leaves drawing stack and watch cursor intact',async()=>{
 const p=await both();await p.ok('watch demand marker zone');const layers=p.layers.slice();append(p,90);
 await p.ok(compare);await p.ok('show first retest for demand');assert.deepEqual(p.layers,layers);
 assert.match(tasks.pollZoneWatch(p.env),/First retest/);
});
test('retest evidence locates the selected visit relative to its own marker',async()=>{
 const p=await both();append(p,90);await p.ok(compare);
 assert.match(await p.ok('show first retest for demand'),/3 bars after marker/);
 assert.match(await p.ok('which zone is untouched?'),/Neither verified untouched/);
});
test('expired conversational reference requires explicit refresh',async()=>{
 const p=await both();await p.ok(compare);p.env.now=()=>301000;
 assert.equal((await p.ask('show distances')).ok,false);await p.ok(compare);
 assert.match(await p.ok('show distances'),/close 110/);
});
