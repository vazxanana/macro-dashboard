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
const summary='summarize trendline false breakouts',depth='which had the deepest overshoot',median='what was the median completed recovery time';
async function sample(layout){
 const p=await page(layout);
 p.finish(99,1,200);p.finish(101,95,101);p.finish(103,1,104);
 p.finish(107,103,112);p.finish(105,104,113);p.finish(104,103,200);
 p.finish(105);p.finish(106);p.finish(107);p.finish(111);
 return p;
}
test('summary separates resolved breaks and pending samples and selects earliest peak',async()=>{
 const p=await sample();
 assert.match(await p.ok(summary+' within 3 completed bars on drawing 1'),/4 closing breaks, 1 pending.*1 of 3 resolved breaks failed.*2 returned.*Median recovery time 2.5 completed bars.*false breakout 2 of 2.*high 112.*9 above the moving line at 103/);
 assert.equal(p.moves.length,0);assert.equal(p.layers.length,1);
});
test('failure question respects window and does not mistake a late return for an on-time one',async()=>{
 const p=await sample();await p.ok('show trendline false breakouts');
 assert.match(await p.ok('how many failed to return'),/1 of 3/);
 assert.match(await p.ok('how many breaks failed to return within 2 bars'),/2 of 3/);
 assert.match(await p.ok(median),/Median recovery time 2 completed bars across 1 return only/);
 assert.equal((await p.ask('how many failed to return within 51 bars')).ok,false);
});
test('closing depth uses prices instead of range, exclusions protect approval and return',async()=>{
 const p=await sample();await p.ok(summary);
 assert.match(await p.ok('which had the deepest closing overshoot'),/close 107.*4 above.*103.*Closes only/);
 await p.ok('use 2 bars');
 assert.match(await p.ok('which had deepest overshoot relative to the moving line'),/low 95.*6 below.*101/);
 assert.match(await p.ok('show deepest closing overshoot'),/close 99.*1 below.*100/);
});
test('median for odd sample includes equal close bars and opposite breaks',async()=>{
 const p=await sample();await p.ok(summary+' within 4 candles');
 assert.match(await p.ok(median),/Median recovery time 3 completed bars across 3 returns.*range 2 to 4/);
});
test('zero history, unresolved and resolved without returns remain distinct',async()=>{
 const p=await page();
 assert.match(await p.ok(summary),/0 completed bars.*No resolved closing breaks/);
 p.finish(99);assert.match(await p.ok(summary),/1 pending.*No completed returns/);
 p.finish(100);p.finish(101);p.finish(102);
 assert.match(await p.ok(summary),/1 of 1 resolved break failed.*No completed returns/);
 assert.match(await p.ok(depth),/No completed returns/);
});
test('earliest tied breakout selected, including equal peak distances on opposite sides',async()=>{
 const p=await page();p.finish(99,1,200);p.finish(102);p.finish(101);
 assert.match(await p.ok(summary),/false breakout 1 of 2.*close 99.*2 tied, earliest shown/);
 assert.match(await p.ok('show the overshoot candle'),/close 99 vs projected 100/);
});
test('navigate peak, break and return with guarded restore after summary',async()=>{
 const p=await sample();await p.ok(summary);await p.ok(median);
 assert.match(await p.ok('show the overshoot candle'),/high 112.*vs projected 103/);
 await p.ok('zoom to the overshoot candle');await p.ok('focus on the break candle');await p.ok('zoom to the return candle');
 assert.deepEqual(p.moves.map(m=>m.from),[16,15,18]);
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('closing peak remains selected across evidence navigation',async()=>{
 const p=await sample();await p.ok(summary+' within 2 bars');await p.ok('show deepest closing overshoot');
 await p.ok('show the return candle');await p.ok('zoom to the overshoot candle');
 assert.equal(p.moves[0].from,13);
});
test('summary from pending filter considers the entire history',async()=>{
 const p=await sample();await p.ok(summary);await p.ok('show pending breaks');
 assert.match(await p.ok(median),/2.5 completed bars/);
 assert.match(await p.ok(depth),/false breakout 2 of 2/);
});
test('forming changes ignored and revised closed evidence requires refresh',async()=>{
 const p=await sample();await p.ok(summary);p.bars.at(-1).high=9999;
 assert.match(await p.ok(depth),/high 112/);p.bars[24].high=125;
 assert.match((await p.ask(depth)).text,/refresh breakout history/);
 await p.ok('refresh breakout history');assert.match(await p.ok(depth),/high 125.*21 above/);
});
for(const [name,change] of Object.entries({
 anchor:p=>p.bars[10].low++,timeline:p=>p.bars[12].time++,panel:p=>p.state.activeChart++,
 expired:p=>p.env.now=()=>61000,newClose:p=>p.finish(113),replay:p=>p.cx.replay=()=>true
}))test('queued overshoot review rejects '+name,async()=>{
 const p=await sample();await p.ok(summary);const plan=p.plan(depth);change(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('linked panels allow summary without moving views',async()=>{
 const p=await sample(2);await p.ok(summary);
 assert.equal((await p.ask('zoom to the overshoot candle')).ok,false);assert.equal(p.moves.length,0);
});
