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
const compare='compare channel breaks 1 and 2';
async function sample(prices=[105,114,109,101,102,106,111,109],left=110,right=110,layout=1){
 const p=await page(left,right,0,layout);
 p.finish(120);
 for(const [i,v] of prices.entries())p.finish(v,Math.min(v,[1,114,1,100,102,1][i]??v),Math.max(v,[200,119,200,101,102,200][i]??v));
 await p.ok(review);return p;
}
test('channel-relative maximum uses the moving edge and the width of that candle',async()=>{
 const p=await sample();
 assert.match(await p.ok(compare),/Break 2 went further.*Break 2 had more outside closes.*Break 1 returned sooner.*Peak close 114 vs edge 110.*4 units, 50% of width 8.*Peak close 102 vs edge 105.*3 units, 60% of width 5/);
 assert.equal(p.layers.length,2);assert.equal(p.moves.length,0);
});
test('unit and wick revisions recompute peaks and exclude the recovery wick',async()=>{
 const p=await sample();await p.ok(compare);
 assert.match(await p.ok('use price units'),/Break 1 went further.*Peak close 101 vs edge 104/);
 assert.match(await p.ok('include wicks'),/Peak high 119.*9 units.*Peak low 100.*4 units/);
 assert.match(await p.ok('use channel widths'),/Break 1 went further.*112.5%/);
 assert.match(await p.ok('use closes only'),/Break 2 went further.*Peak close 102/);
});
test('duration counts uninterrupted completed outside closes and identifies edge returns',async()=>{
 const p=await sample();await p.ok(compare);
 assert.match(await p.ok('which stayed outside longer'),/Break 2 had more outside closes.*1 completed bar outside.*2 completed bars outside/);
 assert.match(await p.ok('which recovered faster'),/Break 1 returned sooner.*Returned inside.*Returned on the edge.*close 106 after 2 completed bars/);
});
test('replace either slot, swap, retain units, and reject duplicate or missing revisions atomically',async()=>{
 const p=await sample();await p.ok('compare first and latest channel breaks');await p.ok('use price units');
 assert.match(await p.ok('replace the first episode with break 2'),/price units.*Break 2 below.*Break 3 above/);
 assert.equal((await p.ask('change the second one to 2')).ok,false);
 assert.equal((await p.ask('replace first break with 9')).ok,false);
 assert.match(await p.ok('swap the episodes'),/Break 3 above.*Break 2 below/);
 assert.match(await p.ok('change second episode to first'),/Break 3 above.*Break 1 above/);
 assert.match(await p.ok('compare recovery'),/Equal recovery times/);
});
test('forming extremes and closes cannot resolve the last open break',async()=>{
 const p=await sample([105,114,109,101,102]);
 p.bars.at(-1).close=108;
 assert.match(await p.ok(compare),/requires two verified returns.*Observed counts only.*Still outside/);
 assert.doesNotMatch(await p.ok('include wicks'),/Peak low 1 vs/);
});
test('side jumps stop the episode without manufacturing a recovery',async()=>{
 const p=await sample([105,114,99,108,112,109]);
 assert.match(await p.ok(compare),/Equal outside close counts.*requires two verified returns.*Interrupted.*switched sides.*Break 2 above/);
});
test('zero-width reset keeps pre-cross and post-cross episodes separate',async()=>{
 const p=await sample([102,104,103,103.5,106,105],103,103);
 assert.match(await p.ok(compare),/Interrupted.*channel reset.*Break 2 above.*edge 105/);
});
test('identical selections, missing history and initial outside observations cannot produce a pair',async()=>{
 const p=await sample([111,108,114]);
 assert.equal((await p.ask(compare)).ok,false);
 assert.equal((await p.ask('compare first and latest channel breaks')).ok,false);
 const q=await page();await q.ok(review);assert.equal((await q.ask(compare)).ok,false);
});
test('fresh window requires new selection, same episode identifiers use window history',async()=>{
 const p=await sample();await p.ok(compare);await p.ok('show last 6 channel bars');
 assert.match(await p.ok(compare),/Break 1 below.*Break 2 above/);
});
test('read-only comparison preserves pending approval and leaves linked chart unmoved',async()=>{
 const p=await sample(undefined,110,110,2);await p.ok('draw a box around the last 10 candles');
 await p.ok(compare);await p.ok('compare time outside');await p.ok('approve drawing');
 assert.equal(p.layers.length,3);assert.equal(p.moves.length,0);
});
for(const [what,edit] of Object.entries({
 'early anchor':p=>p.bars[10].low++,'second anchor':p=>p.bars[17].high++,
 'new close':p=>p.finish(107),'revised return':p=>p.bars[23].close++,
 'timeline':p=>p.bars[12].time++,'expired selection':p=>p.env.now=()=>61000,
 'replay':p=>p.cx.replay=()=>true,'panel switch':p=>p.state.activeChart++,
 'hidden panel':p=>p.cx.visible=()=>false,'superseded selection':p=>p.ok('swap the episodes')
}))test('queued comparison revision rejects '+what,async()=>{
 const p=await sample();await p.ok(compare);const plan=p.plan('which recovered faster');await edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('undo restores the prior pair and measurement choices, leaving invalid edits out of history',async()=>{
 const p=await sample();await p.ok('compare breakout episodes 1 and 2');
 const undo='undo episode comparison edit';
 assert.equal((await p.ask(undo)).ok,false);
 await p.ok('replace second one with latest');await p.ok('include wicks');await p.ok('use price units');
 assert.equal((await p.ask('replace first one with latest')).ok,false);
 assert.match(await p.ok(undo),/percentage.*Peak high 119/);
 assert.match(await p.ok(undo),/Peak close 114.*Break 3 above/);
 assert.match(await p.ok(undo),/Break 1 above.*Break 2 below/);
 assert.equal((await p.ask(undo)).ok,false);assert.equal(p.moves.length,0);
});
test('equal distances on opposing boundaries remain tied',async()=>{
 const p=await sample([102,106,104,102,105],96,99);
 assert.match(await p.ok('compare channel breakout 1 with breakout 2'),/Equal excursions.*Equal outside close counts.*Equal recovery times/);
});
