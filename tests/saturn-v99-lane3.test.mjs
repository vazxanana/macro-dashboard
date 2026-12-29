import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw 2 support levels and 2 resistance levels over 20 bars';
async function page(repeat=false,approve=true){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:100,close:100,low:99,high:101,
   ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104},20:{high:120,low:80,close:100}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const finish=(close,low=close,high=close)=>{
  const t=bars.at(-1).time;
  Object.assign(bars.at(-1),{open:close,close,low,high});
  bars.push({time:t+60,open:100,close:100,low:1,high:999});
 };
 if(repeat)bars[15].low=96; if(approve){await ok(command);await ok('approve drawing');}
 return {bars,layers,state,cx,env,ask,plan,ok,finish};
}
const line='draw a trendline through marked support 2 and resistance 1';
test('sorts marked lows and highs and waits for exact approval',async()=>{
 const p=await page();
 const text=await p.ok('connect resistance 1 to support 2');
 assert.match(text,/support 2 at 94.*resistance 1 at 104.*confirm line on panel 2 low 17 at 94, high 8 at 104/);
 assert.equal(p.layers.length,1);
 await p.ok('confirm line on panel 2 low 17 at 94, high 8 at 104');assert.equal(p.layers.length,2);
});
test('explain four distinct selected points with confirmation evidence',async()=>{
 const p=await page();await p.ok('preview a trend line through support 2, resistance 2, support 1 and resistance 1');
 assert.match(await p.ok('why these pivots?'),/low undercut two neighbours on each side, confirmed .*Point 4.*high exceeded/);
});
test('change endpoint, undo and redo without drawing',async()=>{
 const p=await page();await p.ok(line);
 assert.match(await p.ok('replace point 2 with support 1'),/low 11 at 96/);
 assert.match(await p.ok('undo pivot edit'),/high 8 at 104/);
 assert.match(await p.ok('redo pivot edit'),/low 11 at 96/);assert.equal(p.layers.length,1);
});
test('repeated level defaults to latest with explicit first available',async()=>{
 const p=await page(true);assert.match(await p.ok('connect support 2 to support 1'),/latest of 2.*low 5 at 96/);
 assert.match(await p.ok('change point 2 to first pivot of support 1'),/first of 2.*low 11 at 96/);
});
test('same price can connect two distinct candles',async()=>{
 const p=await page(true);assert.match(await p.ok('connect first support 1 to latest support 1'),/low 11 at 96, low 5 at 96/);
});
test('absent ranks list approved choices and duplicates fail',async()=>{
 const p=await page();assert.match((await p.ask('connect support 3 to resistance 1')).text,/support 2 at 94/);
 assert.equal((await p.ask('connect support 1 to support 1')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('unapproved levels cannot supply anchors',async()=>{
 const p=await page(false,false);await p.ok(command);assert.equal((await p.ask(line)).ok,false);
 assert.equal(p.layers.length,0);
});
test('changed neighbour before preview invalidates original evidence',async()=>{
 const p=await page();p.bars[2].low=93;assert.equal((await p.ask(line)).ok,false);
});
test('wrong order and unmarked free edits leave original anchors intact',async()=>{
 const p=await page();await p.ok('connect support 2 to resistance 2');
 assert.equal((await p.ask('move point 1 to support 1')).ok,false);
 assert.equal((await p.ask('move point 2 to high 4 bars ago')).ok,false);
 assert.match(await p.ok('review marked line'),/low 17 at 94, high 14 at 106/);
});
test('old approval cannot commit revised preview',async()=>{
 const p=await page();await p.ok(line);const stale=p.plan('approve drawing');
 await p.ok('set point 2 to support 1');assert.equal((await tasks.run(stale,p.env)).ok,false);
 await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
test('additional closes preserve original ranks and adjust offsets',async()=>{
 const p=await page();p.finish(90);assert.match(await p.ok(line),/low 18 at 94, high 9 at 104/);
});
test('panel change and expiry block approval',async()=>{
 const p=await page();await p.ok(line);p.state.activeChart=1;assert.equal((await p.ask('approve drawing')).ok,false);
 p.state.activeChart=2;await p.ok(line);p.env.now=()=>31000;assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
test('attachment rollback leaves original levels intact',async()=>{
 const p=await page();await p.ok(line);const original=p.layers[0];
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[3].low=93;};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,[original]);
});
test('undo approved line leaves source levels available for another preview',async()=>{
 const p=await page(),source=p.layers[0];await p.ok(line);await p.ok('approve drawing');
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[source]);await p.ok(line);
});
test('approval rejects changed historical proof without moving either endpoint',async()=>{
 const p=await page();await p.ok(line);p.bars[2].low=93;
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,1);
});
