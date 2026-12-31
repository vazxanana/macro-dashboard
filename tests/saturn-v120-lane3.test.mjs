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
test('minute pair resolves exact UTC candle opens without a study',async()=>{
 const p=study(prices);assert.match(await p.ok(box),/22:16:20 to .*22:23:20 UTC .*8 completed candles.*89 to 90.*3 matching.*22:19:20 UTC/);assert.equal(p.layers.length,0);
});
test('resistance uses highest wick and upper body edge',async()=>{
 const p=study(prices);p.bars[5].high=115;p.bars[5].open=112;
 assert.match(await p.ok('resistance zone between 2023-11-14 22:16:20 UTC and 22:23:20'),/112 to 115.*22:18:20 UTC.*Open 112/);
});
test('support uses lower body edge, not necessarily close',async()=>{
 const p=study(prices);Object.assign(p.bars[7],{open:88,low:85});
 assert.match(await p.ok(box),/85 to 88.*22:20:20 UTC/);
});
test('marker anchors known candle over requested inclusive duration',async()=>{
 const p=await picked();assert.match(await p.ok(anchor),/From joint marker.*22:22:20 to .*22:25:20 UTC.*4 completed.*110 to 111.*first candle/);
});
test('marker defaults to latest completed close and skips forming bar',async()=>{
 const p=await picked();assert.match(await p.ok('support at the marker'),/22:22:20 to .*22:29:20 UTC.*109 to 110/);
});
test('review preserves approval, exact box coordinates and original layers',async()=>{
 const p=await picked(),base=p.layers.slice();await p.ok(anchor);const step=p.plan(approve);assert.match(await p.ok('why there'),/Open 110, high 111, low 109, close 110/);
 assert.ok((await tasks.run(step,p.env)).ok);assert.deepEqual(paint(p).find(o=>o[0]==='fillRect'),['fillRect',9,89,3,1]);assert.deepEqual(labels(p),['resistance']);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,base);
});
test('line conversion uses exact endpoint highs with signed slope',async()=>{
 const p=await picked();await p.ok(anchor);assert.match(await p.ok('make it a line'),/Endpoint highs 111 to 91.*-6.666666667/);await p.ok(approve);
 assert.deepEqual(paint(p).filter(o=>['moveTo','lineTo'].includes(o[0])),[['moveTo',9,89],['lineTo',12,109]]);
});
test('support line and extension recalculate endpoint lows',async()=>{
 const p=study(prices);assert.match(await p.ok('support line from 22:16 to 22:20'),/Endpoint lows 109 to 89/);
 assert.match(await p.ok('extend to 22:24'),/Endpoint lows 109 to 109.*per bar 0/);
});
test('side correction and undo reject obsolete approval',async()=>{
 const p=study(prices);await p.ok(box);const old=p.plan(approve);assert.match(await p.ok('switch to resistance'),/110 to 111/);
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.match(await p.ok('undo level edit'),/support box.*89 to 90/);
});
test('switches between first last and extreme source candles',async()=>{
 const p=study(prices);await p.ok(box);assert.match(await p.ok('use first candle'),/109 to 110.*22:16:20 UTC/);
 assert.match(await p.ok('use last candle'),/109 to 110.*22:23:20 UTC/);assert.match(await p.ok('use extreme candle'),/89 to 90/);
});
test('full candle vs wick and cancellation',async()=>{
 const p=study(prices);await p.ok(box);assert.match(await p.ok('use full candle'),/Full candle 89 to 91/);
 assert.match(await p.ok('wick only'),/89 to 90/);await p.ok('cancel level preview');assert.equal((await p.ask(approve)).ok,false);
});
test('wickless candle refuses invented box',async()=>{
 const p=study(prices);p.bars[6].low=p.bars[6].open=80;assert.match((await p.ask(box)).text,/No measurable low wick/);
});
test('missing interval, reversed dates and forming endpoint rejected',async()=>{
 const p=study(prices);for(const q of ['support from 22:23 to 22:16','support from 22:16 to 22:30'])assert.equal((await p.ask(q)).ok,false);
 p.bars.splice(5,1);assert.match((await p.ask(box)).text,/gap/);
});
test('ambiguous minutes require seconds',async()=>{
 const p=study(prices);p.state.frame='30s';p.bars.forEach((b,i)=>b.time=1700000000+i*30);
 assert.equal((await p.ask('support from 22:14 to 22:16')).ok,false);
 assert.match(await p.ok('support from 22:14:20 to 22:16:20'),/5 completed/);
});
test('marker selection cannot drift or expire into a different request',async()=>{
 const p=await picked(),step=p.plan(anchor);await p.ok('latest joint marker');assert.equal((await tasks.run(step,p.env)).ok,false);
 p.env.now=()=>31001;assert.equal((await p.ask(anchor)).ok,false);
});
test('approval rejects changed selected marker without modifying rule',async()=>{
 const p=await picked();await p.ok(anchor);await p.ok('latest joint marker');assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,3);
});
test('panel, expiry and changed interior evidence reject approval',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>p.env.now=()=>31001,p=>p.bars[6].high++]){
 const p=study(prices);await p.ok(box);change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('attachment race rolls back only the new drawing',async()=>{
 const p=await picked();await p.ok(anchor);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[10].high++};assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,3);
});
test('approved explanation and rendering remain pinned to original history',async()=>{
 const p=study(prices);await p.ok(box);await p.ok(approve);append(p,80);assert.match(await p.ok('explain support box'),/89 to 90/);
 assert.equal((await p.ask('explain resistance box')).ok,false);p.bars[6].low--;assert.equal((await p.ask('explain level drawing')).ok,false);assert.deepEqual(labels(p),[]);
});
test('marker drawing checks original calculation history outside box after approval',async()=>{
 const p=await picked();await p.ok('support from the selected live indicator marker for 3 bars');await p.ok(approve);
 assert.deepEqual(labels(p),['support']);p.bars[3].high++;assert.deepEqual(labels(p),[]);assert.equal((await p.ask('explain level drawing')).ok,false);
});
