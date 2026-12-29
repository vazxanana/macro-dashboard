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
const focus='zoom to the beginning of run 2',restore='restore my chart view';
test('focus distinct start, end and interruption then restore the original chart',async()=>{
 const p=await sample();
 assert.match(await p.ok(focus),/Run 2.*First close.*105.5/);
 assert.match(await p.ok('take me to its end'),/Last qualifying close.*108/);
 assert.match(await p.ok('focus on the interrupting candle'),/Interrupted by outside close.*109.5/);
 assert.deepEqual(p.moves.map(m=>m.from),[17,19,20]);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:1,to:16});assert.equal(p.layers.length,2);
});
test('text inspection remembers exact selected close and follows it with custom context',async()=>{
 const p=await sample();await p.ok('inspect run 2');await p.ok('show close 2 of that run');
 assert.equal(p.moves.length,0);
 assert.match(await p.ok('zoom to the selected close with 1 bar of context'),/Close 2 of 3.*close 107.*100%/);
 assert.deepEqual(p.moves[0],{from:22,to:28});
 assert.equal((await p.ask('focus on close 4 of run 2')).ok,false);
 await p.ok('focus on that');assert.equal(p.moves[1].from,18);
});
test('text interruption selects the actual next candle, even at equality',async()=>{
 const p=await sample();await p.ok('inspect first streak');await p.ok('what interrupted it');
 assert.match(await p.ok('zoom in on that'),/midpoint close.*104/);
 assert.equal(p.moves[0].from,16);
});
test('whole run and filtered navigation use stable run numbers',async()=>{
 const p=await sample();
 await p.ok('focus on the longest upper half streak with 1 bar of context');
 assert.deepEqual(p.moves[0],{from:21,to:29});
 assert.match(await p.ok('zoom to the start of the next upper-half run'),/Run 4.*110.5/);
 assert.match(await p.ok('focus on end of previous lower half run'),/Run 3.*108/);
 assert.match(await p.ok('focus on the interruption'),/opposite half.*110.5/);
});
test('ongoing streak has no interruption, sample boundary is labeled',async()=>{
 const p=await sample();assert.match(await p.ok('focus on end of current run'),/still active.*112/);
 assert.equal((await p.ask('zoom to its interruption')).ok,false);
 assert.match(await p.ok('focus on start of first run'),/sample boundary.*101/);
 assert.equal(p.moves.length,2);
});
test('zero width and boundary reversals interrupt runs on the correct candle',async()=>{
 for(const [level,reason] of [[103,/zero width.*103/],[103.5,/boundary order reversal.*103.5/]]){
  const p=await sample([101,102,103,103.5,103.5],level,level);
  assert.match(await p.ok('focus on interruption of run 1'),reason);
  assert.equal(p.moves[0].from,level===103?16:17);
 }
});
test('summary, missing current run, unselected close and revised window fail safely',async()=>{
 const p=await sample([101,102,108]);
 assert.equal((await p.ask('focus on the beginning')).ok,false);
 assert.equal((await p.ask('zoom to current run')).ok,false);
 await p.ok('inspect run 1');assert.equal((await p.ask('focus on selected close')).ok,false);
 await p.ok('show last 2 channel bars');assert.equal((await p.ask('zoom to that run')).ok,false);
 assert.equal(p.moves.length,0);
});
test('explicit channel streak zoom works from position review and preserves pending preview',async()=>{
 const p=await sample();await p.ok(position);await p.ok('draw a box around the last 10 candles');
 await p.ok('zoom to the end of channel streak 2');await p.ok('approve drawing');assert.equal(p.layers.length,3);
});
test('manual pan survives queued zoom, read-only followup and restore',async()=>{
 const p=await sample(),plan=p.plan(focus);p.scale.setVisibleLogicalRange({from:2,to:17});
 assert.equal((await tasks.run(plan,p.env)).ok,false);
 await p.ok('inspect run 2');assert.equal((await p.ask('focus on the end')).ok,false);
 await p.ok('refresh channel streaks');await p.ok(focus);p.scale.setVisibleLogicalRange({from:4,to:19});
 assert.equal((await p.ask(restore)).ok,false);assert.deepEqual(p.moves.at(-1),{from:4,to:19});
});
for(const [what,edit] of Object.entries({
 'early anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'new close':p=>p.finish(111),'revised interruption':p=>p.bars[27].close++,
 'timeline':p=>p.bars[3].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expiry':p=>p.env.now=()=>61000,'replay':p=>p.cx.replay=()=>true,
 'panel switch':p=>p.state.activeChart++,'hidden panel':p=>p.cx.visible=()=>false,
 'superseded selection':p=>p.ok('inspect run 1')
}))test('queued navigation rejects '+what,async()=>{
 const p=await sample();await p.ok('inspect run 2');const plan=p.plan('focus on end');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('linked chart allows reading only',async()=>{
 const p=await sample(undefined,96,99,2);await p.ok('inspect run 1');
 assert.match((await p.ask(focus)).text,/single chart/);assert.equal(p.moves.length,0);
});
test('revision during zoom blocks confirmation, guarded restore checks all timestamps',async()=>{
 const p=await sample(),set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;p.bars[27].close++;};
 assert.equal((await p.ask(focus)).ok,false);p.bars[3].time++;
 assert.equal((await p.ask(restore)).ok,false);p.bars[3].time--;await p.ok(restore);
 assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('fresh jump after verified restore retains selection and rejects old queued plan',async()=>{
 const p=await sample();await p.ok(focus);const queued=p.plan('focus on its end');
 await p.ok(restore);assert.equal((await tasks.run(queued,p.env)).ok,false);
 await p.ok('focus on its end');assert.equal(p.moves.at(-1).from,19);
});
test('adjacent close commands cannot cross a run boundary',async()=>{
 const p=await sample();await p.ok(focus);
 assert.equal((await p.ask('zoom to previous close')).ok,false);
 assert.match(await p.ok('zoom to next close'),/Close 2 of 3.*107/);
 assert.match(await p.ok('focus on the next close'),/Close 3 of 3.*108/);
 assert.equal((await p.ask('focus on next close')).ok,false);
 await p.ok('focus on previous close');assert.deepEqual(p.moves.map(m=>m.from),[17,18,19,18]);
});
test('failed range application rolls back without replacing an intervening pan',async()=>{
 for(const pan of [false,true]){
  const p=await sample(),set=p.scale.setVisibleLogicalRange;
  p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;if(pan)set({from:6,to:18});throw Error('chart failure');};
  assert.equal((await p.ask(focus)).ok,false);
  assert.deepEqual(p.moves.at(-1),pan?{from:6,to:18}:{from:1,to:16});
 }
});
