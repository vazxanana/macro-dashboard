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
 if(repeat)bars[15].low=96; if(approve){await ok(command);await ok('approve drawing');}
 return {bars,layers,state,cx,env,ask,plan,ok};
}
const line='draw a trendline through marked support 2 and resistance 1';
const path='connect support 2 to resistance 2 to support 1 to resistance 1';
async function preview(q=path,repeat=false){const p=await page(repeat);await p.ok(q);return p;}
test('slope preserves direction and sign for each segment',async()=>{
 const p=await preview();
 assert.match(await p.ok('what is the slope of the marked line?'),/Segment 1 rising .*4 per bar.*Segment 2 falling .*-3.33333333333 per bar.*Segment 3 rising/);
 assert.match(await p.ok('slope of segment 3'),/^Segment 3 rising .*2.66666666667/);
});
test('next anchor by rank and timestamp, no extrapolation',async()=>{
 const p=await preview();
 assert.match(await p.ok('what is the price at the next anchor?'),/Anchor 2 .*resistance 2 at 106, 14 bars ago/);
 assert.match(await p.ok('price at next anchor after point 2'),/Anchor 3 .*support 1 at 96/);
 assert.equal((await p.ask('price at next anchor after point 4')).ok,false);
});
test('historical extension compares with the actual pivot',async()=>{
 const p=await preview();assert.match(await p.ok('extend segment 1 to the next anchor'),/anchor 3 .*gives 118.*Actual pivot 96.*-22/);
 assert.equal((await p.ask('project segment 3 to next anchor')).ok,false);
});
test('intermediate contacts exclude all endpoints and classify bodies and wicks',async()=>{
 const p=await preview('connect support 2 to resistance 2');
 assert.match(await p.ok('show intermediate contacts'),/0 of 2.*Anchors excluded/);
 const q=await preview('connect support 1 to resistance 1');
 assert.match(await q.ok('contacts between anchors'),/0 of 2/);
 const r=await preview(line);
 assert.match(await r.ok('how many intermediate contacts?'),/2 of 8.*0 body, 2 wick only/);
});
test('exact body contact at a completed candle',async()=>{
 const p=await page(false,false);Object.assign(p.bars[4],{open:98,low:98});
 await p.ok(command);await p.ok('approve drawing');await p.ok(path);
 assert.match(await p.ok('intermediate contacts on segment 1'),/1 of 2.*1 body, 0 wick only.*16 bars ago.*at 98/);
 assert.match(await p.ok('where does the line cross 98'),/Segment 1 crosses 16 bars ago/);
});
test('level between adjacent candles gives bounding timestamps',async()=>{
 const p=await preview(line);
 assert.match(await p.ok('where does the marked line cross 100?'),/between 12 bars ago .* and 11 bars ago .*11.6 bars ago.*No intrabar timing/);
});
test('numbered level resolves against approved ranks and finds each crossing',async()=>{
 const p=await preview();
 assert.match(await p.ok('where does it cross resistance 1?'),/resistance 1 at 104.*Segment 1 crosses.*Segment 2 crosses.*Anchor 4 endpoint/);
 assert.equal((await p.ask('where does it cross support 9?')).ok,false);
});
test('shared turning vertex counted once',async()=>{
 const p=await preview();const text=await p.ok('where does the line meet 106?');
 assert.match(text,/Anchor 2 touch and reversal/);assert.equal(text.split('14 bars ago').length,2);
});
test('flat overlap and absent level are distinct',async()=>{
 const p=await preview('connect first support 1 to latest support 1',true);
 assert.match(await p.ok('where does the marked line cross support 1'),/Overlap from 11 bars ago .*to 5 bars ago/);
 assert.match(await p.ok('where does it cross 97'),/No intersection/);
});
test('price lookup uses only bounded completed positions',async()=>{
 const p=await preview();
 assert.match(await p.ok('where was the marked line 16 bars ago?'),/Line 98, close 100/);
 for(const ago of [0,7,18])assert.equal((await p.ask('where was the marked line '+ago+' bars ago')).ok,false);
});
test('invalid inputs preserve exact approval and deadline',async()=>{
 const p=await preview(line);p.env.now=()=>26000;
 for(const q of ['where does it cross -1','where does it cross Infinity','slope for segment 0','price at anchor 0'])
  assert.equal((await p.ask(q)).ok,false,q);
 await p.ok('slope');assert.equal(p.layers.length,1);assert.match(await p.ok('review marked line'),/low 17 at 94, high 8 at 104.*5 seconds left/);
 await p.ok('approve drawing');assert.equal(p.layers.length,2);
});
test('stale question cannot follow an edit, changed candles cancel approval',async()=>{
 const p=await preview(line);const queued=p.plan('slope');
 await p.ok('replace point 2 with support 1');assert.equal((await tasks.run(queued,p.env)).ok,false);
 p.bars[2].low=92;assert.equal((await p.ask('slope')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
