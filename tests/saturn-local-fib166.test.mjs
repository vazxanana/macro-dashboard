import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

async function page(){
 const bars=Array.from({length:20},(_,i)=>({time:1700000000+i*3600,open:100,close:101,high:110,low:90,
   ...({4:{low:80},10:{high:120,low:81},12:{low:85},16:{high:115},19:{high:117}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/3600,getVisibleRange:()=>({to:bars.at(-1).time})})},
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>200-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await ok('draw fibonacci retracement over the last 20 candles');
 return {bars,layers,state,env,ask,plan,ok};
}
test('compare a closed-window alternative without changing or prematurely approving the drawing',async()=>{
 const p=await page();
 const trial=await p.ok('what if I move anchor B to the highest high in the last five closed candles?');
 assert.match(trial,/B high 115.*50% at 97.5 • down 2.5/s);
 assert.match(await p.ok('how would the midpoint change?'),/100 → 97.5/);
 assert.match(await p.ok('review fib anchors'),/from 80 to 120/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.match(await p.ok('use that fib alternative'),/from 80 to 115/);
 assert.deepEqual(p.layers,[]);
 await p.ok('approve drawing');
 assert.equal(p.layers.length,1);
});
test('shift both anchors and switch mode as one reversible preview edit',async()=>{
 const p=await page();
 assert.match(await p.ok('shift both anchors two bars later then reverse the swing and switch to extensions'),/extensions from 110 to 90/);
 assert.match(await p.ok('undo fib edit'),/retracement from 80 to 120/);
 assert.match(await p.ok('redo fib edit'),/extensions from 110 to 90/);
 assert.match((await p.ask('move anchor A to close then move anchor B to close')).text,/Edit 2/);
 assert.match(await p.ok('review fib anchors'),/extensions from 110 to 90/);
 assert.deepEqual(p.layers,[]);
});
test('body edges and wick changes use the same candle and reject outdated alternative choices',async()=>{
 const p=await page();
 await p.ok('what if we move both anchors to the body edge?');
 const stale=p.plan('use that fib alternative');
 await p.ok('what if we switch to extensions?');
 assert.match(await p.ok('what about 50%?'),/would be removed/);
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 await p.ok('discard that fib alternative');
 assert.match(await p.ok('move both anchors to the body edge'),/from 100 to 101/);
 assert.match(await p.ok('move anchor B to the nearest wick'),/from 100 to 120/);
});
test('a moving alternative and elapsed time cannot be approved by stale reference',async()=>{
 const p=await page();
 await p.ok('what if I move anchor B to high 0 bars ago?');
 p.bars.at(-1).high=118;
 assert.match((await p.ask('use that fib alternative')).text,/anchor moved/);
 assert.match(await p.ok('review fib anchors'),/from 80 to 120/);
 p.env.now=()=>31000;
 assert.equal((await p.ask('review that fib alternative')).ok,false);
 assert.deepEqual(p.layers,[]);
});
