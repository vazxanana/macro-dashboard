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
const compare='compare trendlines 1 and 2';
async function sample(...args){
 const p=await page(...args);
 for(const price of [99,100,103,103.5,105,104])p.finish(price);
 return p;
}
test('cross between sampled positions gives both bounding levels and no made-up time',async()=>{
 const p=await sample();
 assert.match(await p.ok(compare),/5 of 5 shared.*Crossed between.*#1 103, #2 103.5.*#1 104, #2 103.5.*Exact time unknown.*#1 higher.*Diverging.*0.5 to 1.5/);
 assert.match(await p.ok('did they cross'),/Crossed between/);
 assert.match(await p.ok('swap the lines'),/Drawings 2 and 1.*#1 higher.*Slopes 0 and 1/);
 assert.deepEqual(p.moves,[]);assert.equal(p.layers.length,2);
});
test('staggered approvals align per-line indices and remove early crossing',async()=>{
 const p=await sample(101,101,2);
 assert.match(await p.ok('compare trend line 1 with trend line 2'),/5 of 5 shared.*No crossing.*#1 107, #2 101/);
});
test('exact meeting requires both sides to count as a cross',async()=>{
 const p=await sample(103,103);
 assert.match(await p.ok('did trendlines 1 and 2 cross'),/Crossed at a sampled position.*#1 103, #2 103, gap 0/);
 assert.match(await p.ok('compare last 3 shared bars'),/Met at.*without a verified side switch/);
 assert.match(await p.ok('use all shared bars'),/Crossed at/);
});
test('parallel and coincident lines',async()=>{
 const p=await sample(96,99);
 assert.match(await p.ok(compare),/No crossing.*Unchanged separation.*gap 2 to 2/);
 const same=await sample(94,97);
 assert.match(await same.ok(compare),/Coincident throughout.*Equal levels/);
});
test('converging and extreme sampled gaps',async()=>{
 const p=await sample(110,110);await p.ok(compare);
 assert.match(await p.ok('are they converging'),/Converging.*gap 6 to 5/);
 assert.match(await p.ok('when were they closest'),/#1 105, #2 110, gap 5/);
 assert.match(await p.ok('when were they farthest apart'),/#1 101, #2 110, gap 9/);
});
test('price classification is exclusive, excludes forming and approval candles',async()=>{
 const p=await sample();await p.ok(compare);
 assert.match(await p.ok('how often did price close between them'),/above both 1, below both 1, strictly between 2, on either line 1.*Latest close 104/);
});
test('read back all verified anchors and compare absolute slopes',async()=>{
 const p=await sample(110,104);await p.ok(compare);
 assert.match(await p.ok('show both sets of anchors'),/low 80.*close 95.*close 98.*slope 1.*high 110.*high 104.*slope -2.*Steeper.*#2/);
});
test('no full bars, one bar, unsupported window and refresh',async()=>{
 const p=await page();
 assert.match(await p.ok(compare),/No shared completed/);p.finish(100);p.finish(99);
 assert.match(await p.ok('refresh line comparison'),/Need two or more/);
 assert.equal((await p.ask('compare last 2 shared bars')).ok,false);
 assert.equal((await p.ask('compare last 0 bars')).ok,false);
});
test('drawing numbers must refer to two different approved trend lines',async()=>{
 const p=await sample();
 for(const q of ['compare trendlines 1 and 1','compare trendlines 1 and 3'])assert.equal((await p.ask(q)).ok,false);
 await p.ok('draw a box around the last 10 candles');await p.ok(compare);
 await p.ok('approve drawing');assert.equal(p.layers.length,3);
 assert.equal((await p.ask('compare trendlines 1 and 3')).ok,false);
});
test('closed revisions require explicit refresh, forming price changes ignored',async()=>{
 const p=await sample();await p.ok(compare);p.bars.at(-1).high++;
 await p.ok('which line is higher');p.bars[22].high++;
 assert.match((await p.ask('are they diverging')).text,/refresh line comparison/);
 await p.ok('refresh line comparison');p.finish(110);
 assert.equal((await p.ask('did they cross')).ok,false);
 assert.match(await p.ok('refresh line comparison'),/6 of 6/);
});
for(const [what,edit] of Object.entries({
 'early anchor':p=>p.bars[10].low++,'second line anchor':p=>p.bars[17].high++,
 'interior timeline':p=>p.bars[12].time++,'missing approval':p=>p.bars.splice(20,1),
 'hidden panel':p=>p.cx.visible=()=>false,'panel switch':p=>p.state.activeChart++,
 'replay':p=>p.cx.replay=()=>true,'expired comparison':p=>p.env.now=()=>61000,
 'superseded comparison':p=>p.ok('swap the lines')
}))test('queued review rejects '+what,async()=>{
 const p=await sample();await p.ok(compare);const plan=p.plan('did they cross');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('linked chart remains read only',async()=>{
 const p=await sample(103,103,0,2);await p.ok(compare);await p.ok('compare their slopes');
 assert.equal(p.moves.length,0);assert.equal(p.layers.length,2);
});
test('crossing explanation names the observed ordering and stays on the chosen pair',async()=>{
 const p=await sample();await p.ok(compare);
 assert.match(await p.ok('explain the crossing'),/from #2 above #1 to #1 above #2/);
 await p.ok('swap the lines');
 assert.match(await p.ok('explain the crossing'),/from #2 above #1 to #1 above #2/);
});
test('prepending older candles preserves anchor offsets and evidence',async()=>{
 const p=await sample();await p.ok(compare);
 p.bars.unshift({...p.bars[0],time:p.bars[0].time-60});
 assert.match(await p.ok('how far apart are they'),/#1 105, #2 103.5, gap 1.5/);
});
