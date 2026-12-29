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
const pivots='draw fibonacci retracement from marked support 2 to resistance 1';
const trend='preview fib on the last approved two-anchor trendline';
async function withLine(){
 const p=await page();await p.ok(line);await p.ok('approve drawing');return p;
}
test('marked pivot order sets prices, panel and approval, undo keeps levels',async()=>{
 const p=await page(),layer=p.layers[0];
 assert.match(await p.ok(pivots),/A low 94 .*17 bars ago.*B high 104 .*8 bars ago.*Rising.*from 94 to 104 on panel 2.*50% at 99/);
 assert.equal(p.layers.length,1);
 assert.match(await p.ok('show fib levels'),/0% at 104 .*23.6% at 101.64 .*38.2% at 100.18 .*50% at 99 .*61.8% at 97.82 .*78.6% at 96.14 .*100% at 94/);
 await p.ok('confirm fib retracement from 94 to 104 on panel 2');assert.equal(p.layers.length,2);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[layer]);
});
test('user order overrides chronological order',async()=>{
 const p=await page();assert.match(await p.ok('draw fib between resistance 1 and support 2'),/Falling.*from 104 to 94/);
 assert.match(await p.ok('show fib levels'),/0% at 94 .*23.6% at 96.36 .*100% at 104/);
});
test('first and latest repeated pivot keep their own timestamps',async()=>{
 const p=await page(true);assert.match(await p.ok('preview fib from first support 1 to resistance 2'),/11 bars ago/);
 await p.ok('cancel fib preview');assert.match(await p.ok('preview fib from latest support 1 to resistance 2'),/5 bars ago/);
});
test('equal prices, duplicate bars, missing ranks and unapproved levels rejected',async()=>{
 const p=await page(true);
 for(const pair of ['first support 1 to latest support 1','support 2 to support 2','support 3 to resistance 1'])
  assert.equal((await p.ask('draw fib from '+pair)).ok,false);
 const empty=await page(false,false);await empty.ok(command);
 assert.equal((await empty.ask(pivots)).ok,false);assert.equal(empty.layers.length,0);
});
test('approved line retains original prices after a new candle and ignores forming extreme',async()=>{
 const p=await withLine();p.finish(95);
 assert.match(await p.ok(trend),/A low 94 .*18 bars ago.*B high 104 .*9 bars ago/);
 await p.ok('approve drawing');assert.equal(p.layers.length,3);
});
test('manual line uses exact close and open fields',async()=>{
 const p=await page();p.bars[4].close=101;
 await p.ok('draw a trend line from close 16 candles ago to open 6 candles ago');await p.ok('approve drawing');
 assert.match(await p.ok('draw fib on my last trend line'),/A close 101 .*B open 100 .*Falling.*50% at 100.5/);
});
test('multi-anchor line alone cannot silently supply a pair',async()=>{
 const p=await page();await p.ok('connect support 2 to resistance 2 and support 1');await p.ok('approve drawing');
 assert.equal((await p.ask(trend)).ok,false);
});
test('reverse, undo and redo preserve source and invalidate queued approval',async()=>{
 const p=await withLine();await p.ok(trend);const old=p.plan('approve drawing');
 assert.match(await p.ok('reverse fib'),/Falling/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match(await p.ok('undo fib edit'),/Rising/);assert.match(await p.ok('redo fib edit'),/Falling/);
 await p.ok('confirm fib retracement from 104 to 94 on panel 2');
});
test('wrong panel, direction and free edits leave exact anchors intact',async()=>{
 const p=await page();await p.ok(pivots);
 for(const q of ['confirm fib retracement from 94 to 104 on panel 1','confirm fib retracement from 104 to 94 on panel 2','move first anchor to high 6 bars ago','reset fib anchors'])
  assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('review fib anchors'),/from 94 to 104 on panel 2/);
});
test('changed pivot evidence outside Fibonacci span blocks approval',async()=>{
 const p=await page();await p.ok(pivots);p.bars[2].low=93;
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,1);
});
test('changed original timeline prevents sourcing trendline',async()=>{
 const p=await withLine();p.bars[5].time++;
 assert.equal((await p.ask(trend)).ok,false);
});
test('panel switch and expired approval fail closed',async()=>{
 const p=await page();await p.ok(pivots);p.state.activeChart=1;
 assert.equal((await p.ask('approve drawing')).ok,false);p.state.activeChart=2;
 await p.ok(pivots);p.env.now=()=>31000;assert.equal((await p.ask('approve drawing')).ok,false);
});
test('synchronous source change rolls back only Fibonacci',async()=>{
 const p=await page(),source=p.layers[0];await p.ok(pivots);
 p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[2].low=93;};
 assert.equal((await p.ask('approve drawing')).ok,false);assert.deepEqual(p.layers,[source]);
});
test('approved falling line paints all seven retracement prices from the older candle',async()=>{
 const p=await page();
 p.cx.chart={timeScale:()=>({timeToCoordinate:t=>(t-p.bars[0].time)/60,getVisibleRange:()=>({to:p.bars.at(-1).time})})};
 p.cx.series.priceToCoordinate=v=>v;
 await p.ok('connect resistance 2 to support 1');await p.ok('approve drawing');
 assert.match(await p.ok(trend),/Falling.*from 106 to 96/);await p.ok('approve drawing');
 const points=[],context={moveTo:(x,y)=>points.push([x,y])};
 for(const k of ['save','beginPath','lineTo','fillText','stroke','restore'])context[k]=()=>{};
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 assert.deepEqual(points,[96,98.36,99.82,101,102.18,103.86,106].map(y=>[6,y]));
});
