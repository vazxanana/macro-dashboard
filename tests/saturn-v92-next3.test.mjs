import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(left=103.5,right=103.5,delay=0,layout=1){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:80+i,close:80+i,low:70+i,high:90+i,
   ...({20:{close:101,high:200,low:1}})[i]}));
 bars[14].high=left;bars[17].high=right;
 let view={from:1,to:16};
 const moves=[],scale={getVisibleLogicalRange:()=>({...view}),setVisibleLogicalRange:r=>{moves.push(r);view={...r};}};
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:1,layout};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   chart:{timeScale:()=>scale},series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const finish=(close,low=close,high=close)=>{
  const t=bars.at(-1).time;
  Object.assign(bars.at(-1),{open:close,close,low,high});
  bars.push({time:t+60,open:100,close:150,low:1,high:999});
 };
 await ok('draw a trend line from low 10 candles ago to close 5 candles ago to close 2 candles ago');
 await ok('approve drawing');
 for(let i=0;i<delay;i++)finish(100+i);
 await ok('draw a trend line from high '+(6+delay)+' candles ago to high '+(3+delay)+' candles ago');
 await ok('approve drawing');
 return {bars,layers,state,cx,env,ask,plan,ok,finish,moves,scale};
}
const review='review the channel between trendlines 1 and 2';
async function sample(values=[102,106,108,105,104,106],left=96,right=99,layout=1){
 const p=await page(left,right,0,layout);
 p.finish(120);for(const v of values)p.finish(v,1,200);
 await p.ok(review);return p;
}
test('channel tracks runs, two directions, boundary return and exact prices',async()=>{
 const p=await sample();
 assert.match(await p.ok(review),/6 of 6.*2 closing breaks, 2 returned.*3 outside closes, 1 boundary close/);
 assert.match(await p.ok('which closes broke outside'),/Break 1 above.*close 106.*lower #1 102, upper #2 104.*Returned inside after 2 bars.*close 105.*Break 2 below.*Returned on the boundary after 1 bar/);
 assert.match(await p.ok('which returned'),/Break 1.*Break 2/);
 assert.deepEqual(p.moves,[]);assert.equal(p.layers.length,2);
});
test('outside closes and individual breaks navigate separately without moving the chart',async()=>{
 const p=await sample();
 await p.ok('show first outside close');assert.match(await p.ok('inspect next outside close'),/continuation of break 1/);
 assert.equal((await p.ask('show next channel break')).ok,false);
 await p.ok('show channel break 2');assert.match(await p.ok('inspect previous channel break'),/Break 1 above/);
 assert.equal((await p.ask('inspect previous channel break')).ok,false);
 assert.match(await p.ok('which closed above'),/2 matching/);
 assert.match(await p.ok('which closed below'),/1 matching/);
});
test('starting outside and wick excursions do not manufacture a closing break',async()=>{
 const p=await sample([100,100,103,105,106]);
 assert.match(await p.ok('show channel history'),/0 closing breaks.*2 outside closes/);
 assert.match(await p.ok('show outside closes'),/sample began outside.*still outside/);
});
test('opposite jump is interrupted, not a return or another verified break',async()=>{
 const p=await sample([102,106,102,105,104]);
 assert.match(await p.ok(review),/2 closing breaks, 0 returned, 1 interrupted, 1 still outside.*1 opposite-side jump/);
 assert.match(await p.ok('show channel breaks'),/switched sides without an inside close/);
 assert.match(await p.ok('which did not return'),/Only uninterrupted open breaks shown. Break 2 below/);
});
test('zero-width candle interrupts tracking and reverses the upper boundary',async()=>{
 const p=await sample([102,104,103,103.5,106,105],103,103);
 assert.match(await p.ok(review),/2 closing breaks, 1 returned, 1 interrupted.*1 zero-width bar.*collapsed to zero.*Crossing sampled/);
 assert.match(await p.ok('show channel breaks'),/channel reset.*Break 2 above.*lower #2 103, upper #1 105/);
});
test('between-bar reversal resets before an apparent return',async()=>{
 const p=await sample([102,104,105,104,104],103.5,103.5);
 assert.match(await p.ok('when did the width collapse or cross'),/Narrowest sampled width 0.5.*switched order.*between bars.*Exact time unknown/);
 assert.match(await p.ok('which returned'),/1 closing break, 0 returned, 1 interrupted/);
});
test('coincident projections have no usable channel',async()=>{
 const p=await sample([100,104,105],94,97);
 assert.match(await p.ok('show channel breaks'),/Zero width throughout.*No usable channel/);
});
test('window cuts off earlier inside evidence and all bars restores it',async()=>{
 const p=await sample();assert.match(await p.ok('show last 5 channel bars'),/5 of 6.*1 closing break/);
 assert.match(await p.ok('use all shared bars'),/2 closing breaks/);
 assert.match(await p.ok('swap the lines'),/Drawings 2 and 1.*2 closing breaks/);
});
test('can start from comparison and preserve pending preview',async()=>{
 const p=await sample();await p.ok('draw a box around the last 10 candles');
 await p.ok('compare trendlines 1 and 2');await p.ok('review the channel');
 await p.ok('approve drawing');assert.equal(p.layers.length,3);assert.equal(p.moves.length,0);
});
test('forming changes ignored, new closes and revisions require refresh',async()=>{
 const p=await sample();p.bars.at(-1).close=110;await p.ok('which returned');
 p.finish(110);assert.match((await p.ask('which returned')).text,/refresh line comparison/);
 assert.match(await p.ok('refresh channel history'),/3 closing breaks/);
 p.bars[22].close=103;assert.equal((await p.ask('which returned')).ok,false);
 assert.match(await p.ok('refresh channel history'),/Breaks require/);
});
for(const [what,edit] of Object.entries({
 'early anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'timeline':p=>p.bars[12].time++,'expired selection':p=>p.env.now=()=>61000,
 'replay':p=>p.cx.replay=()=>true,'panel switch':p=>p.state.activeChart++,
 'hidden panel':p=>p.cx.visible=()=>false,'superseded review':p=>p.ok('swap the lines')
}))test('queued review rejects '+what,async()=>{
 const p=await sample(),plan=p.plan('which returned');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('linked chart stays still',async()=>{
 const p=await sample(undefined,96,99,2);await p.ok('show channel width');await p.ok('show channel returns');
 assert.equal(p.layers.length,2);assert.equal(p.moves.length,0);
});
test('width evidence reports swapped boundaries and exact values',async()=>{
 const p=await sample([102,104,105,104,104],103.5,103.5);
 assert.match(await p.ok('show channel width'),/Sampled width 2.5 to 1.5.*lower #1 103, upper #2 103.5.*lower #2 103.5, upper #1 104/);
});
test('early meeting at the window boundary does not establish a crossing',async()=>{
 const p=await sample([102,104,103,103.5,106,105],103,103);
 assert.match(await p.ok('review the channel over the last 4 candles'),/collapsed to zero.*No observed order reversal/);
});
test('both approvals excluded and only one shared bar cannot establish a break',async()=>{
 const p=await page(96,99,2);p.finish(100);
 assert.match(await p.ok(review),/No shared completed bars/);
 p.finish(120);assert.match(await p.ok('refresh channel history'),/0 closing breaks.*1 outside close/);
});
