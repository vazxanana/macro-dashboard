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
const report='review rolling channel breaks';
async function setup(draw=true){
 const p=page(9);
 const prices=[[10,12,8,10],[10,11,9,10],[10,11,9,10],[11,14,10,13],[10,15,7,9],[8,12,6,6.5],
   [7,15,6,6],[16,18,16,17],[19,20,10,15]];
 prices.forEach(([open,high,low,close],i)=>Object.assign(p.bars[i],{open,high,low,close}));
 if(draw){await p.ok('draw a 3-period closed channel');await p.ok('approve drawing');}
 return p;
}
test('strictly prior window detects first closing break without lookahead',async()=>{
 const p=await setup();await p.ok(report);
 assert.match(await p.ok('show first channel break'),/22:16:20.*Prior window .*22:13:20 to .*22:15:20.*upper 12, midpoint 10, lower 8.*high 14 \(2 above upper\).*close 13 \(1 above upper\).*upper break/);
});
test('scope and separate upper and lower closing counts',async()=>{
 const p=await setup();const text=await p.ok(report);
 assert.match(text,/panel 2 .*drawing 1 .*prior 3 bars. 6 completed comparison bars.*6 verified, 0 skipped.*2 above, 1 below/);
 assert.doesNotMatch(text,/999/);
});
test('latest price comparison distinguishes opening outside and body return',async()=>{
 const p=await setup();assert.match(await p.ok('compare latest high and low with prior rolling channel'),/1 completed comparison bar.*\nLatest .*upper 18.*high 20 \(2 above upper\), low 10 \(4 above lower\), close 15 \(inside\).*upper body return, upper opening gap/);
});
test('two-sided wick counts once, intrabar order unknown',async()=>{
 const p=await setup();await p.ok(report);
 assert.match(await p.ok('inspect latest channel wick'),/1 candle with wick probes.*\n.*outside bar, upper wick, lower wick.*Intrabar order is unknown/);
});
test('equal edges touch without a strict break',async()=>{
 const p=await setup();await p.ok(report);
 assert.match(await p.ok('show first channel touch'),/high 15 \(equal upper\), low 6 \(equal lower\), close 6 \(on boundary\). upper touch, lower touch/);
});
test('whole range beyond edge distinct from gap and return',async()=>{
 const p=await setup();await p.ok(report);
 assert.match(await p.ok('inspect first channel opening gap'),/upper break, upper opening gap, entire range outside/);
 assert.match(await p.ok('show next channel opening gap'),/upper body return/);
});
test('directional navigation retains selection when no match',async()=>{
 const p=await setup();await p.ok(report);await p.ok('show first channel lower break');
 assert.equal((await p.ask('show next channel lower break')).ok,false);
 assert.match(await p.ok('show next channel upper break'),/close 17/);
 assert.match(await p.ok('show previous channel break'),/close 6.5/);
});
test('independent period query requires no drawing or chart edits',async()=>{
 const p=await setup(false);assert.match(await p.ok('review 3-period rolling channel breaks over last 2 bars'),/specified period .*prior 3 bars. 2 completed.*1 above, 0 below/);
 assert.equal(p.layers.length,0);assert.equal((await p.ask(report)).ok,false);
});
test('gap invalidates full affected windows only, recovery uses clean history',async()=>{
 const p=await setup();for(const b of p.bars.slice(4))b.time+=60;
 assert.match(await p.ok(report),/3 verified, 3 skipped.*2 above, 0 below/);
 assert.match(await p.ok('show first channel gap'),/No break inferred/);
 assert.match(await p.ok('show next channel break'),/close 17/);
});
test('latest gap cannot be silently replaced by older break',async()=>{
 const p=await setup();p.bars[8].time+=30;
 assert.match(await p.ok('did the latest completed candle break the prior rolling channel?'),/0 verified, 1 skipped.*\nLatest .*No break inferred/);
});
test('window revisions and failed scope changes retain completed sample',async()=>{
 const p=await setup();await p.ok(report);
 assert.match(await p.ok('review last 3 candles for that channel'),/3 completed comparison bars/);
 for(const n of [0,7])assert.equal((await p.ask('review last '+n+' bars for that channel')).ok,false);
 assert.match(await p.ok('show latest channel break'),/3 completed comparison bars/);
});
test('numbered selection cannot fall back to another overlay or wrong period',async()=>{
 const p=await setup();await p.ok(cmd);await p.ok('approve drawing');
 assert.match(await p.ok(report+' on drawing 1'),/drawing 1 .*prior 3 bars/);
 assert.match(await p.ok(report),/drawing 2 .*prior 5 bars/);
 assert.equal((await p.ask(report+' on drawing 3')).ok,false);
 assert.equal((await p.ask('review 3-period rolling channel breaks on drawing 2')).ok,false);
});
test('revised closed history, panel, expiry and source removal invalidate context',async()=>{
 for(const change of [p=>p.bars[2].high++,p=>p.state.activeChart=1,p=>p.env.now=()=>61000,p=>p.ok('undo Saturn drawing')]){
  const p=await setup();await p.ok(report);await change(p);assert.equal((await p.ask('show first channel break')).ok,false);
 }
});
test('queued request cannot drift, but live ticks and pending preview are isolated',async()=>{
 const p=await setup();const old=p.plan(report);p.bars[2].high++;assert.equal((await tasks.run(old,p.env)).ok,false);
 await p.ok(cmd);const live=p.plan(report);p.bars[9].high++;assert.equal((await tasks.run(live,p.env)).ok,true);
 await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
test('bad source data and insufficient warmup fail explicitly',async()=>{
 const p=await setup(false);assert.match((await p.ask('review 9-bar rolling channel breaks')).text,/Need 10 completed/);
 p.bars[4].high=1;assert.equal((await p.ask('review 3-period rolling channel breaks')).ok,false);
});
