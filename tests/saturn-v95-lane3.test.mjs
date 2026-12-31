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
const position='show channel position between trendlines 1 and 2',last='when was the last verified shift';
const streaks='review channel streaks between trendlines 1 and 2';
async function sample(prices=[101,102.5,104,105.5,107,108,109.5,108,110.5,112],left=96,right=99,layout=1){
 const p=await page(left,right,0,layout);
 p.finish(120);for(const v of prices)p.finish(v,1,200);
 await p.ok(streaks);return p;
}
test('consecutive halves use moving edges and exclude midpoint, outside and forming prices',async()=>{
 const p=await sample();
 assert.match(await p.ok(streaks),/4 observed runs.*Longest.*Run 2.*upper half, 3 consecutive closes.*Latest.*Run 4.*2 consecutive closes/);
 assert.match(await p.ok('show consecutive closes in the lower half'),/2 observed lower-half runs.*Run 1.*2 consecutive/);
 assert.match(await p.ok('show upper-half streaks'),/2 observed upper-half runs.*Run 2/);
});
test('sample boundary and midpoint interruption evidence shows prices and both moving lines',async()=>{
 const p=await sample();
 assert.match(await p.ok('inspect run 1'),/Earlier length unknown.*close 101.*lower #1 101.*upper #2 103.*Last.*close 102.5.*midpoint close.*close 104/);
 assert.match(await p.ok('what interrupted it'),/midpoint close.*midpoint at 50%/);
 assert.match(await p.ok('show the evidence'),/First.*Last/);
});
test('outside and opposite half endings are distinct from an ongoing streak',async()=>{
 const p=await sample();
 assert.match(await p.ok('show longest upper half streak'),/Run 2.*outside close.*109.5/);
 assert.match(await p.ok('show next run'),/Run 3.*opposite half.*110.5/);
 assert.match(await p.ok('show current streak'),/Run 4.*Still active/);
 assert.match(await p.ok('what ended that run'),/Still active/);
 assert.equal((await p.ask('show next run')).ok,false);
 assert.match(await p.ok('show previous lower half run'),/Run 3/);
});
test('midpoint interrupts same-side closes and equal longest ties use earliest',async()=>{
 const p=await sample([101,103,103,105,105]);
 assert.match(await p.ok('show lower half runs'),/3 observed.*earliest tie.*Run 1/);
 assert.match(await p.ok('compare runs 1 and 3'),/Equal observed lengths/);
});
test('compare longest and numbered runs with specific endpoints',async()=>{
 const p=await sample();
 assert.match(await p.ok('compare longest upper and lower runs'),/Run 2 had 1 more close.*Run 2.*close 105.5.*close 108.*Run 1.*close 101/);
 assert.match(await p.ok('compare channel run 3 with run 2'),/Run 2 had 2 more closes.*Run 3.*Run 2/);
 await p.ok('inspect run 3');assert.match(await p.ok('compare with the previous run'),/Run 2 had 2 more/);
});
test('duplicate or absent runs leave selected evidence intact',async()=>{
 const p=await sample();await p.ok('inspect run 3');
 for(const q of ['compare runs 3 and 3','compare runs 2 and 8','inspect run 99'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('why did it end'),/Run 3.*opposite half/);
});
test('current differs from most recent when the final close is outside',async()=>{
 const p=await sample([101,102,108]);
 assert.match(await p.ok('show current streak'),/No current run.*outside/);
 assert.match(await p.ok('show latest run'),/2 consecutive closes.*outside close/);
});
test('same half on opposite sides of a boundary reversal is two runs',async()=>{
 const p=await sample([101,102,103,103.5,103.5],103.5,103.5);
 assert.match(await p.ok('inspect first run'),/3 consecutive closes.*boundary order reversal.*lower #2/);
 assert.match(await p.ok('inspect next run'),/2 consecutive closes/);
});
test('collapsed and zero-width bars never join a streak',async()=>{
 const p=await sample([101,102,103,103,103],103,103);
 assert.match(await p.ok('inspect first run'),/zero width.*no valid half/);
 const q=await sample([101,102],94,97);
 assert.match(await q.ok(streaks),/No runs/);
});
test('last-bar restriction, full window and swapping lines keep run mode',async()=>{
 const p=await sample();await p.ok('inspect run 3');
 assert.match(await p.ok('show last 2 channel bars'),/1 observed run.*Run 1.*2 consecutive/);
 assert.match(await p.ok('use all shared bars'),/4 observed runs/);
 assert.match(await p.ok('swap the lines'),/Drawings 2 and 1.*4 observed runs/);
});
test('manual pan survives reading, linked panels and pending approval remain intact',async()=>{
 const p=await sample(undefined,96,99,2);await p.ok(position);
 p.scale.setVisibleLogicalRange({from:2,to:17});await p.ok('draw a box around the last 10 candles');
 await p.ok('show channel runs');await p.ok('inspect run 1');await p.ok('show the evidence');
 assert.deepEqual(p.moves,[{from:2,to:17}]);assert.equal(p.layers.length,2);
 await p.ok('approve drawing');assert.equal(p.layers.length,3);
});
test('no full candles, refresh after completed close and ignore forming price',async()=>{
 const p=await page(96,99);p.finish(100);assert.match(await p.ok(streaks),/No shared completed/);
 p.finish(101);assert.match((await p.ask('show channel streaks')).text,/refresh line comparison/);
 assert.match(await p.ok('refresh channel streaks'),/1 observed run/);
 p.bars.at(-1).close=102;
 assert.match(await p.ok('show current run'),/1 consecutive close.*Still active/);
});
for(const [what,edit] of Object.entries({
 'anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'new close':p=>p.finish(111),'revised close':p=>p.bars[23].close++,
 'timeline':p=>p.bars[3].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expiry':p=>p.env.now=()=>61000,'replay':p=>p.cx.replay=()=>true,
 'panel switch':p=>p.state.activeChart++,'hidden panel':p=>p.cx.visible=()=>false,
 'superseded selection':p=>p.ok('inspect run 2')
}))test('queued run evidence rejects '+what,async()=>{
 const p=await sample();await p.ok('inspect run 1');const plan=p.plan('what interrupted it');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('interior evidence uses the selected run and never leaks into its interruption',async()=>{
 const p=await sample();await p.ok('inspect run 2');
 assert.match(await p.ok('show close 2 of that run'),/Run 2, close 2 of 3.*close 107.*100%.*midpoint 106/);
 assert.equal((await p.ask('show candle 4 in that run')).ok,false);
 assert.match(await p.ok('what interrupted it'),/Run 2.*outside close/);
 assert.match(await p.ok('inspect candle 1 in run 4'),/Run 4, close 1 of 2.*110.5/);
});
test('switching back to position review preserves midpoint navigation',async()=>{
 const p=await sample();await p.ok('inspect run 2');await p.ok('refresh channel position');
 assert.match(await p.ok('show midpoint crossings'),/verified midpoint shifts/);
});
