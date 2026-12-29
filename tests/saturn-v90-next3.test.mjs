import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function page(layout=1){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:80+i,close:80+i,low:70+i,high:90+i,
   ...({20:{close:101,high:200,low:1}})[i]}));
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
 return {bars,layers,state,cx,env,ask,plan,ok,finish,moves,scale};
}
const review='show trendline false breakouts';
async function sample(layout){
 const p=await page(layout);
 p.finish(99,1,200);p.finish(101);p.finish(103,101,104);p.finish(105,102,106);p.finish(106);p.finish(105);p.finish(104);p.finish(100);
 await p.ok(review);
 return p;
}
test('approval close is eligible but range and forming price are not',async()=>{
 const p=await page();
 assert.match(await p.ok(review),/0 completed.*closing breaks 0/);
 p.finish(99,1,200);
 assert.match(await p.ok(review),/Wick probes 0, closing breaks 1, false breakouts 0, no return 0, pending 1/);
 assert.match(await p.ok('inspect first closing break'),/pending.*Approval price 101.*close 99 vs projected 100/);
});
test('equal close consumes time and the return bar is inclusive',async()=>{
 const p=await sample();
 assert.match(await p.ok('show false breakouts on my trend line within 2 bars on drawing 1'),/Wick probes 1, closing breaks 3, false breakouts 1, no return 1, pending 1/);
 assert.match(await p.ok('inspect first false breakout'),/closing break below.*returned after 2 bars.*close 103 vs projected 102.*close 99 vs projected 100/);
 assert.match(await p.ok('use 1 bar'),/false breakouts 0, no return 3, pending 0/);
 assert.match(await p.ok('change the return window to 4 completed bars'),/false breakouts 2/);
 assert.match(await p.ok('inspect latest false breakout'),/break above.*returned after 4 bars.*close 104 vs projected 106/);
});
test('wick requires open and close on original side, not a gap back or exact touch',async()=>{
 const p=await page();p.finish(101);p.finish(102,101);p.finish(104,101,105);p.finish(105,101,106);p.bars.at(-2).open=101;
 assert.match(await p.ok('show trend line wick probes'),/Wick probes 1, closing breaks 0/);
 assert.match(await p.ok('inspect first wick probe'),/wick below.*extreme 101 across 102/);
 assert.equal((await p.ask('show return candle')).ok,false);
});
test('pending and no-return evidence stay distinct',async()=>{
 const p=await sample();
 assert.match(await p.ok('show breaks without a return'),/1 matching/);
 assert.match(await p.ok('inspect first line event'),/no closing return within 3 bars/);
 await p.ok('show pending breaks');
 assert.match(await p.ok('inspect latest line event'),/pending, 1\/3/);
 assert.equal((await p.ask('focus on return candle')).ok,false);
});
test('inspect and focus break and exact return then restore original range',async()=>{
 const p=await sample();
 await p.ok('inspect first false breakout');
 assert.match(await p.ok('show the return candle'),/return candle.*open 103.*close 103 vs projected 102/);
 assert.equal(p.moves.length,0);
 await p.ok('zoom to the break candle');await p.ok('focus on the return candle');
 assert.deepEqual(p.moves.map(m=>m.from),[13,15]);
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:16});
 assert.equal(p.layers.length,1);
});
test('navigate filtered evidence both directions and respect boundaries',async()=>{
 const p=await sample();await p.ok('use 4 bars');
 await p.ok('zoom to first false breakout');
 assert.match(await p.ok('zoom to next false breakout'),/event 2 of 2.*returned after 4/);
 assert.equal((await p.ask('zoom to next false breakout')).ok,false);
 assert.match(await p.ok('inspect previous false breakout'),/event 1 of 2/);
 assert.equal((await p.ask('inspect next closing break')).ok,false);
});
test('return window limits and explicit drawing selection',async()=>{
 const p=await sample();
 for(const q of ['use 0 bars','try 51 candles'])assert.match((await p.ask(q)).text,/1 to 50/);
 assert.match(await p.ok('try 50 candles'),/within 50/);
 assert.equal((await p.ask(review+' on drawing 2')).ok,false);
});
for(const [what,edit] of Object.entries({
 'first anchor':p=>p.bars[10].low++,
 'middle anchor':p=>p.bars[15].close++,
 'last anchor':p=>p.bars[18].close++,
 'early timeline':p=>p.bars[12].time++,
 'return close':p=>p.bars[22].close--,
 'replay':p=>p.cx.replay=()=>true,
 'hidden panel':p=>p.cx.visible=()=>false,
 'panel switch':p=>p.state.activeChart++
}))test('reject changed '+what,async()=>{
 const p=await sample();edit(p);
 assert.equal((await p.ask('zoom to first false breakout')).ok,false);assert.equal(p.moves.length,0);
});
test('new closed evidence requires refresh, forming changes do not',async()=>{
 const p=await sample();p.bars.at(-1).close=80;
 await p.ok('inspect latest false breakout');p.finish(110);
 assert.match((await p.ask('show the return candle')).text,/refresh breakout history/);
 assert.match(await p.ok('refresh breakout history'),/false breakouts 2/);
});
test('linked chart and queued manual pan protected',async()=>{
 const linked=await sample(2);
 assert.equal((await linked.ask('zoom to first false breakout')).ok,false);assert.equal(linked.moves.length,0);
 const p=await sample(),plan=p.plan('zoom to first false breakout');p.scale.setVisibleLogicalRange({from:2,to:17});
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,1);
});
test('early anchor mutation during zoom prevents confirmation',async()=>{
 const p=await sample(),set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.bars[10].low++;};
 assert.equal((await p.ask('zoom to first false breakout')).ok,false);
 assert.equal(p.moves.length,1);
});
test('read-only evidence preserves a pending drawing and reports exact single-bar returns',async()=>{
 const p=await page();p.finish(99,1,200);p.finish(103);
 await p.ok('draw a box around the last 10 candles');
 assert.match(await p.ok(review),/returned in 1 bar\b/);
 await p.ok('inspect latest false breakout');
 assert.equal(p.layers.length,1);
 await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
test('untouched line and exact equality never manufacture a break',async()=>{
 const p=await page();p.finish(100);p.finish(101);p.finish(103,102,105);
 assert.match(await p.ok(review),/Wick probes 0, closing breaks 0, false breakouts 0/);
});
