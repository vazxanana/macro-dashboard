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
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}
test('completed EMA and Wilder smoothing with price gap exclude live extremes',async()=>{
 const p=study();assert.match(await p.ok(pair),/6 completed candles, 4 plotted readings.*22:18:20 UTC.*Center 108.75, upper 113.75, lower 103.75, width 10. ATR 3.3333333333/);assert.equal(p.layers.length,0);
});
test('gap up and down use opposite true range components',async()=>{
 for(const [last,re] of [[110,/high to previous close 11 and low to previous close 9/],[90,/high to previous close 9 and low to previous close 11/]]){
 const p=study([100,100,100,last]);await p.ok(pair);const text=await p.ok('explain ATR');assert.match(text,/ATR 5.*True range 11.*high minus low 2/);assert.match(text,re);}
});
test('compact syntax supports separately seeded periods and source',async()=>{
 const p=study();assert.match(await p.ok('plot EMA(2) on high +/- 2xATR(3)'),/EMA 2 on high ± 2 × Wilder ATR 3.*4 plotted readings.*Center 110.62962963/);
});
test('omitted ATR period is disclosed as 14',async()=>{
 const p=study(Array(16).fill(100));assert.match(await p.ok('draw 3-period EMA ± 2 ATR'),/Wilder ATR 14.*3 plotted readings/);
});
test('ATR edit changes width without moving EMA',async()=>{
 const p=study();await p.ok(pair);assert.match(await p.ok('set ATR period to 2'),/Center 108.75.*width 9.375. ATR 3.125/);
});
test('EMA period and source updates preserve true range',async()=>{
 const p=study();await p.ok(pair);assert.match(await p.ok('set EMA length to 4'),/Center 107.3.*ATR 3.333/);
 assert.match(await p.ok('change source to low'),/Center 106.3.*ATR 3.333/);
});
test('multiplier and independent edit undo reject superseded approval',async()=>{
 const p=study();await p.ok(pair);const old=p.plan(approve);assert.match(await p.ok('set multiplier to 0.75'),/width 5/);
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.match(await p.ok('undo envelope edit'),/width 10/);
});
test('read-only explanation preserves approval and draws exact upper lower and center',async()=>{
 const p=study();await p.ok(pair);const step=p.plan(approve);await p.ok('how wide are the bands');assert.ok((await tasks.run(step,p.env)).ok);
 const ops=paint(p);assert.deepEqual(ops.filter(o=>o[0]==='lineTo'&&o[1]===5).map(o=>o[2]),[86.25,96.25,91.25]);
 assert.equal(p.layers.length,1);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('display length trims path without reseeding',async()=>{
 const p=study();await p.ok(pair);assert.match(await p.ok('plot last 2 completed bars'),/2 plotted readings.*Center 108.75/);await p.ok(approve);assert.equal(paint(p).find(o=>o[0]==='moveTo')[1],4);
});
test('touch at exact upper boundary is not a closing break',async()=>{
 for(const type of ['touches','breaks']){
 const p=study();await p.ok('draw EMA 3 ± 1 ATR 3');await p.ok('mark '+type);await p.ok(approve);
 assert.equal(paint(p).filter(o=>o[0]==='fillRect').length,type==='touches'?1:0);}
});
test('break and return are marked at different completed closes',async()=>{
 for(const [type,i] of [['breaks',3],['returns',4]]){
 const p=study();await p.ok('draw EMA 3 ± 0.75 ATR 3');await p.ok('mark '+type);await p.ok(approve);
 const marks=paint(p).filter(o=>o[0]==='fillRect');assert.equal(marks.length,1);assert.deepEqual(marks[0].slice(1,3),[i-2.5,87.5]);}
});
test('zero range is explicit and avoids duplicate touch labels',async()=>{
 const p=study(Array(6).fill(100));for(const b of p.bars.slice(0,-1))b.high=b.low=100;
 assert.match(await p.ok(pair),/ATR 0 .*bands coincide/);await p.ok('mark touches');await p.ok(approve);assert.equal(paint(p).some(o=>o[0]==='fillRect'),false);
});
test('missing time intervals require consecutive warmup',async()=>{
 const p=study();p.bars.splice(2,1);assert.match((await p.ask(pair)).text,/Need 4 consecutive completed bars. Found 3 after/);
});
test('invalid settings and expressions preserve valid draft',async()=>{
 const p=study();await p.ok(pair);for(const q of ['set multiplier to -1','set multiplier to 21','set ATR to 1','set EMA to 3.5','use close + eval(1)','show last 5 bars'])
 assert.equal((await p.ask(q)).ok,false);await p.ok(approve);assert.equal(p.layers.length,1);
});
test('cancel leaves no drawing',async()=>{
 const p=study();await p.ok(pair);await p.ok('cancel bands');assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('stale history, expired approval, replay and panel changes block drawing',async()=>{
 for(const change of [p=>p.bars[2].close++,p=>p.env.now=()=>31000,p=>p.cx.replay=()=>true,p=>p.state.activeChart++]){
 const p=study();await p.ok(pair);const step=p.plan(approve);change(p);assert.equal((await tasks.run(step,p.env)).ok,false);assert.equal(p.layers.length,0);}
});
test('attachment-time mutation is rolled back',async()=>{
 const p=study();await p.ok(pair);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[3].high++};assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('duplicate refusal and fixed historical drawing checks',async()=>{
 const p=study();await p.ok(pair);await p.ok(approve);assert.match((await p.ask(pair)).text,/already drawn/);
 p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});assert.equal(paint(p).filter(o=>o[0]==='stroke').length,3);
 p.bars[2].high++;assert.equal(paint(p).some(o=>o[0]==='stroke'),false);
});
test('ATR-first multiple notation and fixed true-range source',async()=>{
 const p=study();assert.match(await p.ok('plot EMA 3 ± ATR(3) × 1.5'),/upper 113.75/);
 assert.match((await p.ask('change ATR source to high')).text,/always uses highs/);
 assert.match(await p.ok('review bands'),/EMA 3 on close.*Center 108.75/);
});
