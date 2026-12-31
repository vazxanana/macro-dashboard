import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='add a custom rolling high/low channel with midpoint over the last 5 closed bars';
function page(n=12){
 const bars=Array.from({length:n+1},(_,i)=>({time:1700000000+i*60,open:10+i,close:11+i,high:12+i,low:9+i}));
 Object.assign(bars.at(-1),{high:999,low:1});
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:x=>x,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 const paint=()=>{
  const lines=[];let path;
  const context={save(){},restore(){},beginPath(){path=[]},moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},stroke(){lines.push(path)}};
  layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
  return lines;
 };
 return {bars,layers,state,cx,env,plan,ask,ok,paint};
}
const start='review rolling channel breaks',review='review retests after the first channel break';
const prices=[[10,12,8,10],[10,11,9,10],[10,11,9,10],[11,14,10,13],
 [13,16,12.5,15],[15,17,12,14],[14,15,11,12],[12,13,10,11],
 [11,12.5,10,11.5],[11.5,14,10,13],[13,14,11.5,13.5]];
async function setup(data=prices){
 const p=page(data.length);
 data.forEach(([open,high,low,close],i)=>Object.assign(p.bars[i],{open,high,low,close}));
 await p.ok('draw a 3-period closed channel');await p.ok('approve drawing');await p.ok(start);
 return p;
}
const compare='compare retests after breaks 1 and 2';
const later=[...prices,[13,14,8,9],[9,10,8,9],[9,12,8,11]];
test('numbering lists only dated closing breaks with direction',async()=>{
 const p=await setup(later);
 assert.match(await p.ok('list channel break dates'),/1 2023-11-14 22:16:20 upper.*2 2023-11-14 22:17:20 upper.*3 2023-11-14 22:24:20 lower/);
});
test('each path freezes its own boundary and crops to available pairs',async()=>{
 const p=await setup();const text=await p.ok(compare);
 assert.match(text,/Matched horizon 6.*Shared calendar candles 5/);
 assert.match(text,/Path A .*frozen high 12.*7 available.*\nFirst retest \+2.*wick touches 1.*failures 1, reclaims 1/);
 assert.match(text,/Path B .*frozen high 14.*6 available.*\nFirst retest \+1.*boundary closes 1/);
 assert.match(text,/Path B retested sooner by 1/);
});
test('exact UTC break timestamps can select reversed order',async()=>{
 const p=await setup();
 assert.match(await p.ok('compare retest paths for breaks 2023-11-14 22:17:20 UTC and 2023-11-14 22:16:20 UTC'),/Path A .*break 2.*\n.*\nPath B .*break 1/);
});
test('upper and lower comparisons respect orientation',async()=>{
 const p=await setup(later);
 const text=await p.ok('compare channel retests after breaks first and latest');
 assert.match(text,/Matched horizon 2/);
 assert.match(text,/Path B .*frozen low 10.*\nFirst retest \+1.*wick touches 1.*failures 1/);
});
test('horizon edits recalculate counts and suppress out-of-scope timing',async()=>{
 const p=await setup();await p.ok(compare);
 assert.match(await p.ok('compare both over 1 bar each'),/Matched horizon 1.*\n.*\nNo retest within matched bars.*\n.*\nFirst retest \+1.*\nBoth paths need/);
 assert.equal((await p.ask('use 0 bars per path')).ok,false);
 assert.match(await p.ok('review retest comparison'),/Matched horizon 1/);
});
test('explicit requested count reports truncated history and no forming extreme',async()=>{
 const p=await setup();const text=await p.ok(compare+' over 20 bars');
 assert.match(text,/Matched horizon 6 completed bars per path, requested 20/);
 assert.doesNotMatch(text,/999/);
});
test('paired bar displays distinct dated evidence including a noncontact candle',async()=>{
 const p=await setup();await p.ok(compare);
 const text=await p.ok('show bar +1 on both paths');
 assert.match(text,/Bar \+1 .*22:17:20 UTC .*open 13, high 16, low 12.5, close 15 \(3 above\).*No contact/);
 assert.match(text,/Bar \+1 .*22:18:20 UTC .*close 14 on boundary.*boundary close/);
});
test('date lookup binds a calendar candle to its own path offset',async()=>{
 const p=await setup();await p.ok(compare);
 assert.match(await p.ok('inspect candle at 2023-11-14 22:18:20 UTC on path A'),/Bar \+2 .*22:18:20/);
 assert.match(await p.ok('inspect candle at 2023-11-14 22:18:20 UTC on path B'),/Bar \+1 .*22:18:20/);
 assert.equal((await p.ask('inspect candle at 2023-11-14 22:18:21 UTC on path B')).ok,false);
});
test('next and previous matched events preserve cursor on missing positions',async()=>{
 const p=await setup();await p.ok(compare);
 assert.match(await p.ok('first paired retest on path A'),/Bar \+2/);
 assert.match(await p.ok('next paired failed retest'),/Bar \+4/);
 assert.equal((await p.ask('next paired failed retest')).ok,false);
 assert.match(await p.ok('previous paired event'),/Bar \+3/);
 assert.match(await p.ok('latest paired reclaim on path A'),/Bar \+6/);
});
test('time gap caps both paths without borrowing later bars',async()=>{
 const p=await setup();for(const b of p.bars.slice(7))b.time+=60;
 await p.ok(start);const text=await p.ok(compare);
 assert.match(text,/Matched horizon 2/);assert.match(text,/stopped at gap before/);
 assert.equal((await p.ask('show bar 3 on both paths')).ok,false);
});
test('break without a full follow-up cannot be compared',async()=>{
 const p=await setup(prices.slice(0,5));assert.match((await p.ask(compare)).text,/No shared follow-up/);
});
test('same or missing break rejected without losing original selection',async()=>{
 const p=await setup();await p.ok('show first channel break');await p.ok('compare retests after breaks selected and 2');
 for(const q of ['1 and 1','1 and 3','0 vs 1'])assert.equal((await p.ask('compare retests after breaks '+q)).ok,false);
 assert.match(await p.ok('which path retested sooner'),/Path B retested sooner/);
});
test('revised candles, expiry, panel change and undo block retained comparisons',async()=>{
 for(const change of [p=>p.bars[5].high++,p=>p.env.now=()=>61000,p=>p.state.activeChart=1,p=>p.ok('undo Saturn drawing')]){
 const p=await setup();await p.ok(compare);await change(p);assert.equal((await p.ask('review retest comparison')).ok,false);
 }
});
test('queued requests cannot overwrite newer selections or alter pending layer',async()=>{
 const p=await setup(),layers=p.layers.slice();await p.ok(cmd);await p.ok(compare);
 const old=p.plan('next paired event');await p.ok('show bar 2');assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.deepEqual(p.layers,layers);await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
test('date pagination keeps global break numbers and rejects missing pages',async()=>{
 const p=await setup(Array.from({length:16},(_,i)=>[10+i,11+i,9+i,11+i]));
 const first=await p.ok('list channel break dates');assert.match(first,/page 1 of 2/);assert.doesNotMatch(first,/11 2023-/);
 assert.match(await p.ok('list channel break dates page 2'),/page 2 of 2 .*11 2023-.*13 2023-/);
 assert.equal((await p.ask('list channel break dates page 3')).ok,false);
 assert.match(await p.ok('compare retests after breaks 10 and 11'),/Matched horizon 2/);
});
