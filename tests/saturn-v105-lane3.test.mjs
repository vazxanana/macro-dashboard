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
test('freeze pre-break high as the rolling channel moves, exclude breakout candle',async()=>{
 const p=await setup();
 assert.match(await p.ok(review),/Upper closing break .*22:16:20 at 13.*Frozen high 12 from .*22:13:20 through .*22:15:20.*7 completed bars.*First retest .*bar \+2/);
});
test('wick touch requires body on break side, including exact tip',async()=>{
 const p=await setup();await p.ok(review);
 assert.match(await p.ok('show first wick touch'),/wick touch 1 of 2 .*22:18:20 .*open 15, high 17, low 12, close 14 \(2 above\)/);
 assert.match(await p.ok('show latest wick touch'),/bar \+7.*low 11.5/);
});
test('boundary close is neutral and retains previous strict side',async()=>{
 const p=await setup();await p.ok(review);
 assert.match(await p.ok('inspect first boundary close'),/bar \+3.*close 12 \(on boundary\)/);
 assert.match(await p.ok('show first failed retest'),/bar \+4.*close 11 \(1 below\)/);
});
test('opposite-side rejection is a contact and only closing back reclaims',async()=>{
 const p=await setup();await p.ok(review);
 assert.match(await p.ok('inspect contact 4'),/bar \+5.*closed on the opposite side/);
 assert.match(await p.ok('show first reclaim'),/reclaim 1 of 1.*bar \+6.*close 13 \(1 above\)/);
});
test('lower break mirrors wick, failure and reclaim conditions',async()=>{
 const p=await setup(prices.map(([o,h,l,c])=>[20-o,20-l,20-h,20-c]));
 assert.match(await p.ok('review retests after first lower break'),/Lower closing break .*Frozen low 8.*wick touches 2.*failed retests 1, reclaims 1/);
 assert.match(await p.ok('show first reclaim'),/close 7 \(1 below\)/);
});
test('opposite closes without range contact do not prove either retest or reclaim',async()=>{
 const p=await setup([...prices.slice(0,4),[11,11,10,10],[13,14,13,14]]);
 assert.match(await p.ok(review),/failed retests 0, reclaims 0, gaps across without contact 2.*No retest observed/);
 assert.match(await p.ok('show next gap across'),/back on break side/);
});
test('step forward and backward by event type without losing position on misses',async()=>{
 const p=await setup();await p.ok(review);
 assert.match(await p.ok('next retest'),/bar \+3/);assert.equal((await p.ask('show retest 99')).ok,false);
 assert.match(await p.ok('previous retest'),/bar \+2/);assert.match(await p.ok('next reclaim'),/bar \+6/);
});
test('origin evidence preserves event selection and original break cursor',async()=>{
 const p=await setup();await p.ok(review);await p.ok('show first failed retest');
 assert.match(await p.ok('review the break candle'),/Break candle .*open 11, high 14, low 10, close 13/);
 assert.match(await p.ok('next retest event'),/bar \+5/);
 assert.match(await p.ok('show next channel break'),/22:17:20.*close 15/);
});
test('limited horizon excludes later failure and labels incomplete sample',async()=>{
 const p=await setup();
 assert.match(await p.ok(review+' within 3 bars'),/3 completed bars examined.*failed retests 0/);
 assert.equal((await p.ask('show latest failed retest')).ok,false);
 assert.match(await p.ok('review channel retests over next 12 bars'),/requested 12.*Incomplete window.*failed retests 1/);
 assert.equal((await p.ask(review+' within 0 bars')).ok,false);
});
test('time gap stops history even if later windows recover',async()=>{
 const p=await setup();for(const b of p.bars.slice(7))b.time+=60;
 await p.ok(start);assert.match(await p.ok(review),/3 completed bars examined.*Stopped at time gap.*failed retests 0/);
});
test('forming extreme cannot invent a retest after the last close',async()=>{
 const p=await setup(prices.slice(0,4));assert.match(await p.ok(review),/0 completed bars.*No continuous completed/);
});
test('a wick selection is not a closing break',async()=>{
 const p=await setup();await p.ok('show first channel wick');
 assert.match((await p.ask('review retests after that break')).text,/Select a closing break/);
});
test('stale queued navigation and historical revisions cannot move the cursor',async()=>{
 const p=await setup();await p.ok(review);const step=p.plan('next retest');await p.ok('show latest wick touch');
 assert.equal((await tasks.run(step,p.env)).ok,false);p.bars[1].high++;
 assert.equal((await p.ask('first reclaim')).ok,false);
});
test('panel switch, expired discussion and removed channel reject follow-ups',async()=>{
 for(const change of [p=>p.state.activeChart=1,p=>p.env.now=()=>61000,p=>p.ok('undo Saturn drawing')]){
  const p=await setup();await p.ok(review);await change(p);assert.equal((await p.ask('show first reclaim')).ok,false);
 }
});
test('no chart mutations, pending overlay keeps approval',async()=>{
 const p=await setup(),original=p.layers.slice();await p.ok(cmd);await p.ok(review);await p.ok('show first reclaim');
 assert.deepEqual(p.layers,original);await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
