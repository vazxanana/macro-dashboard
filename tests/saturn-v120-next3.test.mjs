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
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText','fill'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}
function labels(p){return paint(p).filter(o=>o[0]==='fillText').map(o=>o[1]);}
const rule='create a custom joint indicator for agreements',review='inspect joint indicator';
const points=p=>paint(p).filter(o=>o[0]==='moveTo');
function append(p,close){
 const b=p.bars.at(-1);Object.assign(b,{close,open:close,high:close+1,low:close-1});p.bars.push({...b,time:b.time+60,high:999,close:999});
}
const changes="what changed since creation",revise='change joint indicator to up starts';
async function live(){
 const p=await ready();await p.ok(rule);await p.ok(approve);return p;
}
const box='support box from 22:16 to 22:23',anchor='draw resistance from that marker for 4 bars';
async function picked(){const p=await live();await p.ok('first up joint marker');return p;}
const demand='mark demand from that joint marker',supply='preview supply at the selected marker',history='marker zone history';
async function zone(xs=prices.slice(0,12),choose='first up joint marker',change=()=>{}){
 const p=study(xs);p.bars[5].open=109.5;p.bars[8].open=90.5;change(p);
 for(const q of [band,approve,ma,approve,rule,approve,choose])await p.ok(q);
 return p;
}
function add(p,open,high,low,close){append(p,close);Object.assign(p.bars.at(-2),{open,high,low,close});}
test('demand discloses last down candle, body edge and displacement',async()=>{
 const p=await zone();assert.match(await p.ok(demand),/89 to 90.5.*Last opposing down candle in 8.*22:21:20 UTC.*open 90.5, high 91, low 89, close 90.*22:22:20 UTC.*110 above 91 by 19.*below 89.*Untouched/);assert.equal(p.layers.length,3);
});
test('supply mirrors the rule and marks its invalidation edge',async()=>{
 const p=await zone(prices.slice(0,9),'first down joint marker');assert.match(await p.ok(supply),/109.5 to 111.*opposing up.*90 below 109 by 19.*above 111/);
 await p.ok(approve);assert.deepEqual(labels(p),['Historical supply edge 111']);assert.deepEqual(points(p).at(-1),['moveTo',5,89]);
});
test('automatic side follows verified marker direction and rejects mismatch',async()=>{
 const p=await zone();assert.match((await p.ask(supply)).text,/requires a down marker/);
 assert.match(await p.ok('mark supply or demand from this marker'),/demand marker zone/);
});
test('flat bodies do not substitute for an opposite candle',async()=>{
 const p=await picked();assert.match((await p.ask(demand)).text,/No opposing candle/);
});
test('nearest opposing candle wins over an earlier candidate',async()=>{
 const p=await zone(undefined,undefined,p=>p.bars[7].open=90.75);assert.match(await p.ok(demand),/22:21:20 UTC.*open 90.5/);
});
test('strict displacement rejects equal close',async()=>{
 const p=await zone(undefined,undefined,p=>p.bars[8].high=110);assert.match((await p.ask(demand)).text,/strictly above 110/);
});
test('no subsequent bars means unknown freshness',async()=>{
 const p=await zone(prices.slice(0,10));assert.match(await p.ok(demand),/Freshness is unknown/);
});
test('questions preserve approval and one undo retains live rule and sources',async()=>{
 const p=await zone(),base=p.layers.slice();await p.ok(demand);const queued=p.plan(approve);
 assert.match(await p.ok('what invalidates it'),/strictly below 89/);assert.ok((await tasks.run(queued,p.env)).ok);
 assert.deepEqual(paint(p).find(o=>o[0]==='fillRect'),['fillRect',8,109.5,3,1.5]);assert.deepEqual(points(p).at(-1),['moveTo',8,111]);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,base);
});
test('full candle revision updates coverage and invalidates older confirmation',async()=>{
 const p=await zone();await p.ok(demand);const old=p.plan(approve);assert.match(await p.ok('use full candle'),/89 to 91/);
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.match(await p.ok('undo zone edit'),/89 to 90.5/);await p.ok('cancel marker zone');assert.equal(p.layers.length,3);
});
test('continuous contacts form a single visit until separation',async()=>{
 const p=await zone();await p.ok(demand);await p.ok(approve);append(p,90);append(p,90);append(p,110);append(p,90);
 assert.match(await p.ok(history),/Visits 2, contact candles 3, inside or edge closes 3.*First return .*22:25:20.*Latest separate return .*22:28:20/);
});
test('wick through edge plus close exactly on edge survives',async()=>{
 const p=await zone();await p.ok(demand);await p.ok(approve);add(p,90,90,88,89);
 assert.match(await p.ok(history),/No closing invalidation.*inside or edge closes 1, edge breaches without closing through 1/);
});
test('dual boundary candle reports unknown intrabar order',async()=>{
 const p=await zone();await p.ok(demand);await p.ok(approve);add(p,95,97,88,94);
 assert.match(await p.ok(history),/Both edges exceeded on 1 candle. Intrabar order unknown/);
});
test('demand invalidation stops later visit counting',async()=>{
 const p=await zone();await p.ok(demand);await p.ok(approve);add(p,90,90,85,86);append(p,110);append(p,90);
 assert.match(await p.ok(history),/Invalidated at .*22:25:20 UTC by close 86 beyond 89.*Later bars excluded.*Visits 1, contact candles 1/);
});
test('gap through supply records invalidation without inventing a touch',async()=>{
 const p=await zone(prices.slice(0,9),'first down joint marker');await p.ok(supply);await p.ok(approve);append(p,115);
 assert.match(await p.ok(history),/close 115 beyond 111 without observed contact.*Visits 0/);
});
test('forming bar cannot invalidate supply',async()=>{
 const p=await zone(prices.slice(0,9),'first down joint marker');await p.ok(supply);await p.ok(approve);p.bars.at(-1).close=999;
 assert.match(await p.ok(history),/Untouched/);
});
test('new marker selection or revised history refuses confirmation',async()=>{
 for(const change of [p=>p.ok('first down joint marker'),p=>p.bars[8].open++,p=>append(p,90),p=>p.state.activeChart++,p=>p.env.now=()=>31001]){
 const p=await zone();await p.ok(demand);await change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,3);}
});
test('missing later candle blocks continuous history claim',async()=>{
 const p=await zone();await p.ok(demand);await p.ok(approve);append(p,90);append(p,110);p.bars.splice(-3,1);assert.equal((await p.ask(history)).ok,false);
});
test('duplicate source blocked and corrected source stops rendering',async()=>{
 const p=await zone();await p.ok(demand);await p.ok(approve);assert.match((await p.ask(demand)).text,/already drawn/);
 p.bars[8].high++;assert.deepEqual(labels(p),[]);assert.equal((await p.ask(history)).ok,false);
});
test('correction during attachment leaves original studies intact',async()=>{
 const p=await zone(),base=p.layers.slice();await p.ok(demand);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[8].high++};
 assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,base);
});
test('earlier displacement disqualifies a later marker even when it clears the edge',async()=>{
 const p=await zone(undefined,undefined,p=>{p.bars[7].open=90.5;Object.assign(p.bars[8],{open:92,close:92,high:93,low:91});});
 assert.match((await p.ask(demand)).text,/earlier close already cleared 91 at .*22:21:20/);
});
test('invalidated historical candidate is explicitly disclosed before approval',async()=>{
 const p=await zone([...prices.slice(0,12),85]);assert.match(await p.ok(demand),/Invalidated at .*22:25:20 UTC by close 85 beyond 89/);
 assert.equal(p.layers.length,3);
});

test('duration corrections for support boxes cannot change a marker zone',async()=>{
 const p=await zone();await p.ok(demand);
 for(const q of ['shorten it by 1 bar','shift it back 2 bars'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('use full candle'),/full candle/);
});
