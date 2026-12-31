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
test('creation baseline separates later closes from later markers',async()=>{
 const p=await live();append(p,110);append(p,90);
 assert.match(await p.ok(changes),/22:29:20 UTC with 4 markers. 2 subsequent completed bars, 1 later marker.*up 0, down 1.*4 kept, 0 added, 0 removed/);
});
test('recent joint markers are capped at three in reverse time',async()=>{
 const p=await live();const text=await p.ok('recent joint markers');
 assert.match(text,/22:28:20.*22:25:20.*22:22:20/);assert.doesNotMatch(text,/22:19:20/);
});
test('selected candle provides both study readings and prior spread',async()=>{
 const p=await live();assert.match(await p.ok('inspect joint marker at 2023-11-14 22:19 UTC'),/down close 90.*lower break.*First 96.543.*second 99.375.*prior spread 0.879.*22:18:20.*Lower 93.841/);
 assert.equal((await p.ask('joint marker at 2023-11-14 22:21 UTC')).ok,false);assert.match(await p.ok('why that joint marker'),/22:19:20/);
});
test('marker navigation retains direction and refuses wrapping',async()=>{
 const p=await live();await p.ok('first up joint marker');assert.match(await p.ok('next joint marker'),/22:28:20/);
 assert.equal((await p.ask('next joint marker')).ok,false);assert.match(await p.ok('previous joint marker'),/22:22:20/);
});
test('new marker filter excludes original history',async()=>{
 const p=await live();assert.equal((await p.ask('latest new joint marker')).ok,false);append(p,90);assert.match(await p.ok('first new joint marker'),/22:30:20 UTC .*down close 90/);
});
test('overlapping matches give each contributing timestamp and delay',async()=>{
 const p=await ready(prices,true,'plot EMA 8 minus EMA 9');await p.ok('crosses within 9 bars after each break');await p.ok('create joint rule');await p.ok(approve);
 assert.match(await p.ok('latest joint marker'),/3 triggering starts.*22:22:20.*delay 7 bars.*22:25:20.*delay 4 bars.*22:28:20.*delay 1 bar/);
});
test('visibility toggles only this rule and keeps accumulating completed candles',async()=>{
 const p=await live(),base=p.layers.slice();await p.ok('hide joint indicator');assert.equal(points(p).length,0);append(p,90);
 assert.match(await p.ok(changes),/hidden joint indicator.*1 later marker/);await p.ok('show joint indicator');assert.equal(points(p).length,5);assert.deepEqual(p.layers,base);
});
test('failed visibility update restores original state',async()=>{
 const p=await live();p.layers.at(-1).attached({requestUpdate(){throw Error('view unavailable')}});
 assert.equal((await p.ask('hide joint indicator')).ok,false);assert.equal(points(p).length,4);
});
test('revision previews retained and removed timestamps without moving the active layer',async()=>{
 const p=await live();assert.match(await p.ok(revise),/2 kept, 0 added, 2 removed/);assert.equal(points(p).length,4);
 const step=p.plan(approve);await p.ok('latest joint marker');assert.ok((await tasks.run(step,p.env)).ok);assert.equal(points(p).length,2);assert.equal(p.layers.length,3);
});
test('creation cutoff survives revision with different eligibility',async()=>{
 const p=await live();append(p,90);await p.ok(revise);await p.ok(approve);
 assert.match(await p.ok(changes),/4 markers.*1 subsequent completed bar, 0 later markers.*2 kept, 0 added, 2 removed/);
});
test('multiple revisions restore exact earlier layers and remembered settings',async()=>{
 const p=await live(),original=p.layers.at(-1);await p.ok(revise);await p.ok(approve);const up=p.layers.at(-1);
 await p.ok('change joint rule to down starts');await p.ok(approve);await p.ok('undo Saturn drawing');assert.equal(p.layers.at(-1),up);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.at(-1),original);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,2);assert.match(await p.ok('reuse joint rule'),/4 matches/);
});
test('edit mode switches to an ordered relation and allows draft undo',async()=>{
 const p=await live();await p.ok('edit joint indicator');assert.match(await p.ok(lag),/3 matches, 3 close markers/);
 assert.match(await p.ok('undo joint rule edit'),/4 matches/);await p.ok('cancel joint rule');assert.equal(points(p).length,4);
});
test('cancel or stale approval retains original',async()=>{
 const p=await live(),old=p.layers.at(-1);await p.ok(revise);const step=p.plan(approve);await p.ok('use down starts');
 assert.equal((await tasks.run(step,p.env)).ok,false);await p.ok('cancel joint rule');assert.equal(p.layers.at(-1),old);
});
test('marker cursor expires after history change or another selection',async()=>{
 const p=await live();await p.ok('first joint marker');const queued=p.plan('next joint marker');await p.ok('latest joint marker');assert.equal((await tasks.run(queued,p.env)).ok,false);
 append(p,90);assert.equal((await p.ask('why that joint marker')).ok,false);
});
test('expiry and panel drift block revision approval',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>p.env.now=()=>31000,p=>append(p,90)]){
 const p=await live(),layer=p.layers.at(-1);await p.ok(revise);change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.at(-1),layer);}
});
test('attachment race retains previous indicator and studies',async()=>{
 const p=await live(),base=p.layers.slice();await p.ok(revise);p.cx.series.attachPrimitive=l=>{p.layers.push(l);append(p,90)};
 assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,base);
});
test('detach failure rolls back candidate layer',async()=>{
 const p=await live(),base=p.layers.slice();await p.ok(revise);const detach=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=l=>{if(l===base.at(-1))throw Error('locked');detach(l)};
 assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,base);
});
test('hidden source with corrected history cannot be silently restored',async()=>{
 const p=await live();await p.ok('hide joint indicator');p.bars[4].high++;assert.equal((await p.ask('show joint indicator')).ok,false);
 assert.equal((await p.ask(changes)).ok,false);assert.equal(points(p).length,0);
});
test('a later independent annotation survives replacement and original stack order is restored',async()=>{
 const p=await live(),original=p.layers.at(-1);await p.ok(compare);await p.ok(mark);await p.ok(approve);const note=p.layers.at(-1);
 await p.ok(revise);await p.ok(approve);assert.equal(p.layers.length,4);assert.ok(p.layers.includes(note));assert.ok(!p.layers.includes(original));
 await p.ok('undo Saturn drawing');assert.ok(p.layers.includes(original));assert.ok(p.layers.includes(note));
 await p.ok('undo Saturn drawing');assert.ok(!p.layers.includes(note));assert.ok(p.layers.includes(original));assert.equal(p.layers.length,3);
});
