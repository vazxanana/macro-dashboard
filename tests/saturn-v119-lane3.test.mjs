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
test('jointStudy host route reads all four closed agreements without drawing',async()=>{
 const p=await ready();assert.equal(p.plan(rule)[0].kind,'jointStudy');assert.match(await p.ok(rule),/panel 2.*15 shared completed readings.*4 matches, 4 close markers.*22:28:20 UTC, close 110/i);assert.equal(p.layers.length,2);
});
test('read-only review preserves approval and marks all confirmations at their closes',async()=>{
 const p=await ready();await p.ok(rule);const step=p.plan(approve);await p.ok('review joint rule');assert.ok((await tasks.run(step,p.env)).ok);
 assert.deepEqual(points(p).map(o=>o.slice(1)),[[6,110],[9,90],[12,110],[15,90]]);
});
test('forming ticks are ignored and a newly completed close adds a marker once',async()=>{
 const p=await ready();await p.ok(rule);await p.ok(approve);p.bars.at(-1).close=12;assert.equal(points(p).length,4);
 append(p,90);assert.deepEqual(points(p).at(-1),['moveTo',17,110]);assert.equal(points(p).length,5);assert.match(await p.ok(review),/5 matches.*Added bars 1/);
});
test('reverse line order makes conflicts selectable',async()=>{
 const p=await ready(prices,true,'plot EMA 3 minus EMA 2');await p.ok(rule);assert.match(await p.ok('show conflicts'),/4 matches/);
 await p.ok(approve);assert.equal(points(p).length,4);
});
test('pending filters and undo preserve the earlier rule but invalidate obsolete confirmation',async()=>{
 const p=await ready();await p.ok(rule);const old=p.plan(approve);assert.match(await p.ok('use up starts'),/2 matches/);
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.match(await p.ok('undo joint rule edit'),/4 matches/);
});
test('rule history limit recomputes baseline without borrowing prior crossing',async()=>{
 const p=await ready();await p.ok(rule);assert.match(await p.ok('use last 5 bars'),/5 shared completed readings.*1 match/);
 assert.equal((await p.ask('use last 16 bars')).ok,false);await p.ok(approve);assert.deepEqual(points(p),[['moveTo',15,90]]);
});
test('ordered rule uses later confirmations and leaves incomplete windows unresolved',async()=>{
 const p=await ready();await p.ok(lag);assert.match(await p.ok('create joint rule from this comparison'),/cross then break within 4 bars.*3 matches, 3 close markers, 1 unresolved/);
 await p.ok(approve);assert.deepEqual(points(p).map(o=>o[1]),[9,12,15]);
});
test('ordered overlap groups targets with a count and supports unique allocation',async()=>{
 const p=await ready(prices,true,'plot EMA 8 minus EMA 9');await p.ok('crosses within 9 bars after each break');
 assert.match(await p.ok('preview joint indicator for ordered matches'),/3 matches, 1 close marker/);
 assert.match(await p.ok('use one-to-one'),/1 match, 1 close marker, 2 unresolved/);await p.ok('undo joint rule edit');await p.ok(approve);
 assert.equal(points(p).length,1);assert.deepEqual(labels(p),['×3']);
});
test('order, horizon and relation can be revised in the same draft',async()=>{
 const p=await ready();await p.ok(rule);await p.ok(lag);await p.ok('within 6 bars');await p.ok('use same direction');
 assert.match(await p.ok('reverse order'),/break then cross within 6 bars, same direction.*3 matches/);
});
test('new close resolves historical ordered window without backdating',async()=>{
 const p=await ready();await p.ok(lag);await p.ok('create joint rule');await p.ok(approve);append(p,90);
 assert.deepEqual(points(p).map(o=>o[1]),[9,12,15,17]);
});
test('one undo preserves both sources and approved rule is reusable as a new preview',async()=>{
 const p=await ready(),base=p.layers.slice();await p.ok(rule);await p.ok('use down starts');await p.ok(approve);await p.ok('undo Saturn drawing');
 assert.deepEqual(p.layers,base);assert.match(await p.ok('reuse joint rule'),/down crosses.*2 matches/);assert.equal(p.layers.length,2);
 await p.ok(approve);assert.deepEqual(points(p).map(o=>o[1]),[6,12]);
});
test('cancelled rule never becomes reusable, even in a second session',async()=>{
 const p=await ready();await p.ok(rule);await p.ok('cancel joint rule');assert.equal((await p.ask('reuse joint rule')).ok,false);
 await p.ok(rule);await p.ok(approve);const other=await ready();assert.equal((await other.ask('reuse joint rule')).ok,false);
});
test('duplicate live indicator is blocked',async()=>{
 const p=await ready();await p.ok(rule);await p.ok(approve);assert.equal((await p.ask(rule)).ok,false);assert.equal(p.layers.length,3);
});
test('unapproved pair keeps its own pending approval',async()=>{
 const p=await ready(prices,false);const step=p.plan(approve);assert.equal((await p.ask(rule)).ok,false);assert.ok((await tasks.run(step,p.env)).ok);
});
test('approved inputs must have identical history',async()=>{
 const p=study(prices);await p.ok(band);await p.ok(approve);append(p,90);await p.ok(ma);await p.ok(approve);assert.equal((await p.ask(rule)).ok,false);
});
test('source correction or missing interval pauses drawing and inspection',async()=>{
 for(const change of [p=>p.bars[5].high++,p=>{append(p,90);p.bars.at(-1).time+=60;append(p,110);}]){
 const p=await ready();await p.ok(rule);await p.ok(approve);change(p);assert.equal(points(p).length,0);assert.equal((await p.ask(review)).ok,false);}
});
test('approval checks refreshed history, expiry and scope',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>append(p,90),p=>p.env.now=()=>31000,p=>p.cx.replay=()=>true]){
 const p=await ready();await p.ok(rule);const step=p.plan(approve);change(p);assert.equal((await tasks.run(step,p.env)).ok,false);assert.equal(p.layers.length,2);}
});
test('mutation during attachment rolls back only the rule',async()=>{
 const p=await ready();await p.ok(rule);p.cx.series.attachPrimitive=l=>{p.layers.push(l);append(p,90)};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);
});
test('bounded continuation stops after 300 additional closes',async()=>{
 const p=await ready();await p.ok(rule);await p.ok(approve);for(let i=0;i<300;i++)append(p,i%2?110:90);
 assert.match(await p.ok(review),/Added bars 300 of 300/);append(p,110);assert.equal(points(p).length,0);
});
