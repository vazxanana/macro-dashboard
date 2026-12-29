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
async function span(){
 const p=await ready();await p.ok(lag);await p.ok('within 6 bars');await p.ok('same direction only');await p.ok('first lag match');return p;
}
async function first(){const p=await ready();await p.ok(lag);await p.ok('first lag match');return p;}
test('signed return uses endpoint closes rather than the first average price',async()=>{
 const p=await first();assert.match(await p.ok('how far did price move'),/close 90 at .*22:19:20 UTC to 110 at .*22:22:20 UTC .*change 20 .22.222222222%.*180 seconds/);assert.equal(p.layers.length,2);
});
test('strict interior excludes endpoint wick and reports unknown intrabar order',async()=>{
 const p=await first();assert.match(await p.ok('intervening extremes'),/2 intervening candles, endpoints excluded.*high 91.*low 89.*range 2.*Intrabar order unknown/);
 assert.match(await p.ok('full span range'),/Including endpoints.*high 111.*range 22/);
});
test('ties give first UTC occurrence and repeated count',async()=>{
 const p=await span();assert.match(await p.ok('show match span'),/high 111 at .*22:22:20 UTC .first of 3 ties.*low 89 at .*22:20:20 UTC .first of 2 ties.*high 21, low -1/);
});
test('absolute path distinguishes flat net change and round trip',async()=>{
 const p=await span();assert.match(await p.ok('show close path'),/change 0 .*absolute close changes 40 .*up 1, down 1, unchanged 4/);
});
test('largest close change identifies interval and ties',async()=>{
 const p=await span();assert.match(await p.ok('largest close change'),/change 20 .*2 occurrences.*22:21:20 UTC to .*22:22:20/);
});
test('inspects a strictly interior candle with matched bands and spread',async()=>{
 const p=await span();assert.match(await p.ok('show intervening bar 3'),/22:22:20 UTC high 111, low 109, close 110, spread 2.403.*bands 94.887.*107.455/);
 for(const i of [0,6])assert.equal((await p.ask('intervening bar '+i)).ok,false);
});
test('paired study changes anchored to both exact closes',async()=>{
 const p=await span();assert.match(await p.ok('span study changes'),/MA spread -2.831.*to -2.467.*ATR 9.222.*to 10.843.*Band width 11.066.*13.012/);
});
test('span preview readback preserves queued approval during inspection',async()=>{
 const p=await span();assert.match(await p.ok('mark the ordered match span'),/Full wick box 89 to 111.*Path through 7 completed closes/);
 const step=p.plan(approve);await p.ok('show span movement');assert.equal(p.layers.length,2);assert.ok((await tasks.run(step,p.env)).ok);
 assert.deepEqual(paint(p).find(o=>o[0]==='fillRect'),['fillRect',6,89,6,22]);
});
test('path-only revision draws every actual close and invalidates prior confirmation',async()=>{
 const p=await span();await p.ok('mark span');const step=p.plan(approve);await p.ok('path only');assert.equal((await tasks.run(step,p.env)).ok,false);
 await p.ok(approve);const ops=paint(p);assert.equal(ops.some(o=>o[0]==='fillRect'),false);
 assert.deepEqual(ops.filter(o=>['moveTo','lineTo'].includes(o[0])).map(o=>o.slice(1)),[[6,110],[7,110],[8,110],[9,90],[10,90],[11,90],[12,110]]);
});
test('box-only revision suppresses close path',async()=>{
 const p=await span();await p.ok('mark span');await p.ok('box only');await p.ok(approve);
 assert.equal(paint(p).filter(o=>o[0]==='stroke').length,1);
});
test('extreme labels paint at first matching wick and single undo preserves sources',async()=>{
 const p=await span(),layers=p.layers.slice();await p.ok('mark span');await p.ok('include intervening extremes');await p.ok(approve);
 assert.deepEqual(labels(p),['Inner high','Inner low']);assert.deepEqual(paint(p).filter(o=>o[0]==='moveTo').slice(-2),[['moveTo',9,89],['moveTo',7,111]]);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,layers);
});
test('adjacent endpoints allow path but refuse invented inner tips',async()=>{
 const p=await ready(prices,true,'plot EMA 8 minus EMA 9');await p.ok('crosses within 9 bars after each break');
 assert.match(await p.ok('show span movement'),/Adjacent event candles/);await p.ok('mark span');
 assert.equal((await p.ask('include intervening extremes')).ok,false);await p.ok(approve);assert.deepEqual(labels(p),[]);
});
test('same bar and unresolved windows cannot fabricate spans',async()=>{
 const p=await selected();assert.equal((await p.ask('mark span')).ok,false);await p.ok(lag);await p.ok('latest unresolved');assert.equal((await p.ask('mark span')).ok,false);
});
test('ordered marker layer remains independent of its span and duplicate spans blocked',async()=>{
 const p=await first();await p.ok(mark);await p.ok(approve);const layers=p.layers.slice();await p.ok('mark span');await p.ok(approve);
 assert.match((await p.ask('plot close path')).text,/already drawn/);await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,layers);
});
test('queued measurement refuses shifted selection',async()=>{
 const p=await first();const step=p.plan('show span movement');await p.ok('next lag match');assert.equal((await tasks.run(step,p.env)).ok,false);
 assert.match(await p.ok('show span movement'),/change -20/);
});
test('expiry, panel drift, interior correction and missing bar block span approval',async()=>{
 for(const change of [p=>p.env.now=()=>31001,p=>p.state.activeChart++,p=>p.bars[8].high++,p=>p.bars.splice(8,1)]){
 const p=await span();await p.ok('mark span');change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);}
});
test('attachment race restores original layers and cancellation keeps studies',async()=>{
 const p=await first();await p.ok('mark span');await p.ok('cancel joint annotation');assert.equal(p.layers.length,2);
 await p.ok('mark span');p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[7].low--};assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);
});
test('fixed path survives new candles and hides after interior revision',async()=>{
 const p=await span();await p.ok('mark span');await p.ok(approve);p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});
 assert.ok(paint(p).some(o=>o[0]==='stroke'));p.bars[8].high++;assert.ok(!paint(p).some(o=>o[0]==='stroke'));
});
