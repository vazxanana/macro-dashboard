import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const line='draw a trend line from close 3 candles ago to close 1 candle ago';
const zones='mark supply and demand zones over the last 20 candles';
const compare='compare trend line 1 with supply zone 2';
async function page({layout=1,reverse=false,delay=false}={}){
 const bars=Array.from({length:20},(_,i)=>({time:1700000000+i*60,open:10,close:10,high:11,low:9,
  ...({10:{open:12,close:11,high:15,low:10},12:{close:9},13:{open:8,close:9,high:10,low:5},15:{close:11},
    16:{close:9},18:{close:11}})[i]}));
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
  bars.push({time:t+60,open:10,close:10,low:1,high:99});
 };
 await ok(reverse?zones:line);await ok('approve drawing');
 if(delay)finish(10,9,11);
 await ok(reverse?line:zones);await ok('approve drawing');
 const populate=()=>{finish(12,9,14);finish(11,10,14);finish(13);finish(15);finish(16);};
 return {bars,layers,state,cx,env,ask,plan,ok,finish,moves,populate};
}
test('count completed intersections including boundaries without confusing range and close',async()=>{
 const p=await page();
 assert.match((await p.ask(compare)).text,/No completed candles/);
 p.populate();
 const summary=await p.ok(compare);
 assert.match(summary,/supply zone 2 \[12, 15\].*4\/5.*2\/3 eligible intersections.*3\/4 closed inside/);
 assert.match(await p.ok('inspect first line event'),/12 lower edge.*approval range excluded/);
 assert.match(await p.ok('inspect latest line event'),/15 upper edge/);
 assert.equal(p.layers.length,2);
});
test('filter on actual traded ranges or closes and inspect evidence',async()=>{
 const p=await page();p.populate();await p.ok('did my trend line intersect supply');
 assert.match(await p.ok('only intersections price reached'),/2 matching event candles/);
 assert.match(await p.ok('inspect first line event'),/projection 13 inside.*range reached.*close outside.*Open 11, high 14, low 10, close 11 vs projected 13/);
 assert.match(await p.ok('only intersections with closes inside'),/3 matching event candles/);
 assert.match(await p.ok('show all line intersections'),/4 matching event candles/);
});
test('switch side and inspect nearest miss',async()=>{
 const p=await page();p.populate();await p.ok(compare);
 assert.match(await p.ok('what about demand zone 2'),/0\/5.*Nearest gap 4/);
 await p.ok('show the closest approach');
 assert.match(await p.ok('inspect first line event'),/projection 12 4 above demand zone 2/);
});
test('later zone approval bounds the common sample',async()=>{
 const p=await page({delay:true});p.populate();
 assert.match(await p.ok(compare),/3\/5.*projection 13 inside.*approval range excluded/);
});
test('draw order is explicit and existing line review can select the zone',async()=>{
 const p=await page({reverse:true});p.populate();
 await p.ok('show trend line crosses');
 assert.match(await p.ok('compare it with supply zone 1'),/Drawing 2.*4\/5/);
 assert.equal((await p.ask(compare)).ok,false);
});
test('zoom to filtered event and restore original view',async()=>{
 const p=await page();p.populate();await p.ok(compare);await p.ok('only intersections price reached');
 assert.match(await p.ok('zoom to first line event'),/projection 13 inside/);
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:1,to:16});
});
test('linked panels keep their view',async()=>{
 const p=await page({layout:2});p.populate();await p.ok(compare);
 assert.equal((await p.ask('zoom to first line event')).ok,false);assert.equal(p.moves.length,0);
});
for(const [name,change] of Object.entries({expired:p=>p.env.now=()=>61000,correction:p=>p.bars[19].low++,
 panel:p=>p.state.activeChart=2,replay:p=>p.cx.replay=()=>true,truncated:p=>p.bars.splice(0,20),
 anchor:p=>p.bars[16].close++,undo:p=>p.ok('undo Saturn drawing')}))
 test('reject stale intersection after '+name,async()=>{
  const p=await page();p.populate();await p.ok(compare);await p.ok('inspect first line event');
  const late=p.plan('next line event');await change(p);
  assert.equal((await tasks.run(late,p.env)).ok,false);
 });
test('a later line approval excludes earlier zone history',async()=>{
 const p=await page({reverse:true,delay:true});p.populate();
 assert.match(await p.ok('compare trend line 2 with supply zone 1'),/0\/5 completed candle positions/);
});
test('ambiguous zones require a number, unrelated previews survive comparison',async()=>{
 const p=await page();await p.ok('mark supply over the last 20 candles');await p.ok('approve drawing');
 p.populate();
 assert.match((await p.ask('compare my trend line with supply')).text,/Available drawings.*2, 3/);
 await p.ok('draw a box around the last 10 candles');
 assert.match(await p.ok('compare trend line 1 with supply zone 3'),/4\/5/);
 await p.ok('approve drawing');assert.equal(p.layers.length,4);
});
test('ambiguous lines require a number and a distinct projection gives different evidence',async()=>{
 const p=await page();await p.ok('draw a trend line from low 6 candles ago to high 5 candles ago');await p.ok('approve drawing');
 p.populate();
 const ambiguous=await p.ask('did my trend line intersect demand');
 assert.match(ambiguous.text,/by number/);
 assert.match(await p.ok('compare trend line 3 with supply zone 2'),/0\/5/);
});
