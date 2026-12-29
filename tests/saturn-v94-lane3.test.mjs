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
async function sample(prices=[101,103,104,105.5,106.5,106,108.5],left=96,right=99,layout=1){
 const p=await page(left,right,0,layout);
 p.finish(120);for(const v of prices)p.finish(v,1,200);
 await p.ok(position);return p;
}
test('upper lower and exact midpoint counts use completed closes and moving boundaries',async()=>{
 const p=await sample();
 assert.match(await p.ok('compare channel halves'),/7 in channel.*upper 3, lower 2, midpoint 2.*More upper-half.*3 verified midpoint shifts, 2 up and 1 down.*close 108.5.*upper half at 75%.*midpoint 108/);
 assert.match(await p.ok('show lower half closes'),/2 matching.*close 101.*0%/);
 assert.match(await p.ok('show midpoint closes'),/2 matching.*close 103.*50%.*close 104/);
});
test('bridge midpoint closes only within an uninterrupted channel',async()=>{
 const p=await sample();assert.match(await p.ok('inspect first midpoint shift'),/lower to upper.*close 101.*2 intervening midpoint closes.*close 105.5/);
 assert.match(await p.ok('show the next shift'),/Shift 2 of 3.*upper to lower.*close 106.5.*close 106 /);
 assert.match(await p.ok('what happened after that shift'),/Next completed candle.*108.5/);
 assert.match(await p.ok('show the evidence'),/Shift 2 of 3/);
 await p.ok('show the previous shift');assert.equal((await p.ask('show the previous shift')).ok,false);
});
test('last shift evidence never uses forming prices',async()=>{
 const p=await sample();
 assert.match(await p.ok(last),/Shift 3 of 3.*lower to upper/);
 assert.match(await p.ok('show the next close'),/No later completed close/);
 assert.match(await p.ok('show midpoint crossings'),/Last verified.*Shift 3/);
 assert.match(await p.ok('explain that shift'),/Shift 3/);
});
test('close outside resets and upper boundary counts as upper half',async()=>{
 const p=await sample([101,106,105,106]);
 assert.match(await p.ok('show channel position'),/upper 2, lower 1.*Excluded 1 outside.*0 verified/);
 assert.match(await p.ok('show upper half closes'),/100%/);
 assert.match(await p.ok(last),/No uninterrupted side change/);
});
test('midpoint equality alone cannot switch halves',async()=>{
 const p=await sample([102,103,104]);
 assert.match(await p.ok('show midpoint crossings'),/0 verified/);
 assert.match(await p.ok('which half was the latest close in'),/midpoint at 50%/);
});
test('zero width and between-bar order reversals reset side tracking',async()=>{
 const p=await sample([101,102,103,104,105],103,103);
 assert.match(await p.ok('show channel position'),/upper 2, lower 2.*1 zero-width.*0 verified/);
 const q=await sample([101,102,103,104,105],103.5,103.5);
 assert.match(await q.ok('show channel position'),/upper 2, lower 3.*0 zero-width.*0 verified/);
 assert.match(await q.ok('show upper half closes'),/lower #2 103.5.*upper #1 104/);
});
test('entirely collapsed or outside never infers a side',async()=>{
 const p=await sample([101,102],94,97);
 assert.match(await p.ok(last),/2 zero-width.*No eligible.*zero width, no valid half/);
 const q=await sample([120,120]);
 assert.match(await q.ok('show channel position'),/2 outside.*No eligible/);
});
test('window changes and swaps preserve position mode and reset selected shift',async()=>{
 const p=await sample();await p.ok(last);
 assert.match(await p.ok('show last 2 channel bars'),/upper 1, lower 1.*1 verified/);
 assert.equal((await p.ask('show the evidence')).ok,false);
 assert.match(await p.ok('use all shared bars'),/3 verified/);
 assert.match(await p.ok('swap the lines'),/Drawings 2 and 1.*3 verified/);
});
test('follow up from channel history keeps previews, layers and linked ranges intact',async()=>{
 const p=await sample(undefined,96,99,2);await p.ok(review);await p.ok('draw a box around the last 10 candles');
 await p.ok('where did price sit inside the channel');await p.ok('show midpoint shift 2');
 assert.equal(p.layers.length,2);assert.equal(p.moves.length,0);await p.ok('approve drawing');assert.equal(p.layers.length,3);
});
test('approval-only and new close require explicit refresh',async()=>{
 const p=await page(96,99);p.finish(101);
 assert.match(await p.ok(position),/No shared completed/);p.finish(102);
 assert.match((await p.ask(last)).text,/refresh line comparison/);
 assert.match(await p.ok('refresh channel position'),/midpoint 1/);
});
test('forming price and older prepended bars preserve selected shift',async()=>{
 const p=await sample();await p.ok(last);p.bars.at(-1).high++;
 p.bars.unshift({...p.bars[0],time:p.bars[0].time-60});
 assert.match(await p.ok('show the evidence'),/Shift 3/);
});
for(const [what,edit] of Object.entries({
 'anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'new close':p=>p.finish(107),'revised close':p=>p.bars[23].close++,
 'timeline':p=>p.bars[3].time++,'forming timestamp':p=>p.bars.at(-1).time++,
 'expiry':p=>p.env.now=()=>61000,'replay':p=>p.cx.replay=()=>true,
 'panel switch':p=>p.state.activeChart++,'hidden panel':p=>p.cx.visible=()=>false,
 'superseded selection':p=>p.ok('swap the lines')
}))test('queued evidence rejects '+what,async()=>{
 const p=await sample();await p.ok(last);const plan=p.plan('show the evidence');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('fractional edges preserve decimal midpoint and distinguish nearby strict closes',async()=>{
 const p=await sample([101.1,102.2,103.3],94.4,97.4);
 assert.match(await p.ok('show channel position'),/upper 1, lower 1, midpoint 1.*1 verified midpoint shift,/);
 assert.match(await p.ok(last),/1 intervening midpoint close.*75%/);
});
test('outside close immediately after a shift reports the end of continuity',async()=>{
 const p=await sample([101,104,108,104]);await p.ok('inspect first midpoint crossing');
 assert.match(await p.ok('show the next close'),/close 108.*outside.*Channel continuity ended/);
 assert.match(await p.ok('show channel midpoint crossings'),/1 verified midpoint shift,/);
});
