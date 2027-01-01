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
test('repair one failed anchor without changing the approved chart',async()=>{
 const p=await page();
 assert.match((await p.ask('move anchor A to close then move anchor B to close')).text,/drop fib step 2/);
 assert.match(await p.ok('list fib edits'),/2\. move anchor b to close • needs correction/);
 assert.match(await p.ok('replace fib step 2 with move anchor B to high'),/Alternative only/);
 assert.match(await p.ok('review fib anchors'),/from 80 to 120/);
 assert.match(await p.ok('undo fib correction'),/Edit 2/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 await p.ok('drop fib step 2');
 assert.match(await p.ok('use that fib alternative'),/from 101 to 120/);
 assert.deepEqual(p.layers,[]);
});
test('reorder and insert while rejecting stale followups',async()=>{
 const p=await page();
 await p.ok('what if I flip the fib and switch to extensions?');
 const stale=p.plan('drop fib step 1');
 await p.ok('swap fib steps 1 and 2');
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 await p.ok('insert before fib step 2 move anchor B to high');
 await p.ok('insert after fib step 3 switch to retracements');
 assert.match(await p.ok('explain fib step 2'),/2\. move anchor b to high/);
 assert.match(await p.ok('list fib edits'),/1\. switch to extensions.*3\. flip the fib.*4\. switch to retracements/s);
 assert.equal((await p.ask('drop fib step 5')).ok,false);
 assert.equal((await p.ask('replace fib step 1 with approve drawing')).ok,false);
 await p.ok('drop fib step 1?');
 assert.match(await p.ok('list fib edits'),/1\. switch to extensions/);
 await p.ok('discard fib alternative');
 assert.equal((await p.ask('list fib edits')).ok,false);
 assert.deepEqual(p.layers,[]);
});
test('a spoken what-if changes the calculation without replacing the saved choice',async()=>{
 const p=await page();
 await p.ok('what if I move anchor B to high 3 bars ago then flip the fib?');
 const result=await p.ok('swap fib steps 1 and 2?');
 assert.match(result,/Hypothetical only.*saved alternative.*50% at 117.5.*1\. flip the fib/s);
 assert.match(await p.ok('list fib edits'),/1\. move anchor b to high 3 bars ago/);
 assert.match(await p.ok('use that fib alternative'),/from 115 to 80/);
 assert.deepEqual(p.layers,[]);
});
