import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw 2 support levels and 2 resistance levels over 20 bars';
async function page(){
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
 Object.assign(bars[4],{close:102,high:102});Object.assign(bars[7],{close:98,low:98}); await ok(command);await ok('approve drawing');
 return {bars,layers,state,cx,env,ask,plan,ok,finish};
}
async function prepare(preview=false){
 const p=await page();
 await p.ok('mark supply and demand zones over the last 20 candles');await p.ok('approve drawing');
 await p.ok('draw fib from support 2 to resistance 2');
 if(!preview)await p.ok('approve drawing');
 return p;
}
test('approved retracement and exact marked rank identify scope and decimal gap',async()=>{
 const p=await prepare();
 assert.match(await p.ok('compare Fibonacci 38.2% with resistance 1'),/xau 1h .*panel 2 .*Fib drawing 3 38.2% at 101.416 .*drawing 1 resistance 1 at 104 .*Fib 2.584 below/);
});
test('nearest by retracement price and explicit rank',async()=>{
 const p=await prepare();
 assert.match(await p.ok('how far is fib 78.6% from nearest support'),/support 1 at 96 .*0.568 above/);
 assert.match(await p.ok('what about support 2'),/support 2 at 94 .*2.568 above/);
});
test('exact match at zero and full retracement',async()=>{
 const p=await prepare();
 assert.match(await p.ok('compare fib 0% to resistance 2'),/exact match, gap 0/);
 assert.match(await p.ok('compare fib 100% to support 2'),/exact match, gap 0/);
});
test('inside supply reports both edges and gap',async()=>{
 const p=await prepare();
 assert.match(await p.ok('is fib 38.2% inside supply'),/drawing 2 supply 100 to 106 .*inside, gap 0, 1.416 from lower and 4.584 from upper/);
});
test('zone boundaries distinguished from interior',async()=>{
 const p=await prepare();
 assert.match(await p.ok('compare fib 50% with demand'),/upper edge, gap 0/);
 assert.match(await p.ok('and supply'),/lower edge, gap 0/);
});
test('follow-up keeps percentage or target and reports outside side',async()=>{
 const p=await prepare();
 await p.ok('compare fib 50% against supply');
 assert.match(await p.ok('what about 61.8%'),/61.8% at 98.584 .*1.416 below lower edge/);
 assert.match(await p.ok('and demand'),/inside, gap 0/);
 assert.match(await p.ok('and 38.2%'),/1.416 above upper edge/);
});
test('preview comparison follows reversal and preserves approval timer',async()=>{
 const p=await prepare(true);await p.ok('reverse fib');p.env.now=()=>26000;
 assert.match(await p.ok('compare fib 38.2% to demand'),/Fib preview 38.2% at 98.584/);
 assert.match(await p.ok('review fib anchors'),/5 seconds left/);assert.equal(p.layers.length,2);
 await p.ok('approve drawing');assert.equal(p.layers.length,3);
});
test('explicit drawing IDs select approved geometry while another preview waits',async()=>{
 const p=await prepare();await p.ok('draw fib from resistance 2 to support 2');
 assert.match(await p.ok('compare fib drawing 3 38.2% with supply on drawing 2'),/101.416/);
 assert.match(await p.ok('compare approved fib 38.2% with support 1'),/101.416/);
 assert.match(await p.ok('compare preview fib 38.2% with support 1'),/98.584/);
 assert.equal(p.layers.length,3);
});
test('unsupported ratios ranks and mismatched drawings do not substitute',async()=>{
 const p=await prepare();
 for(const q of ['compare fib 42% with demand','compare fib 50% with resistance 3','compare fib drawing 1 50% with supply','compare fib 50% with demand on drawing 1'])
  assert.equal((await p.ask(q)).ok,false,q);
});
test('original evidence changes block answers and new bars preserve geometry',async()=>{
 const p=await prepare();p.finish(101);
 assert.match(await p.ok('compare fib 50% with support 1'),/Fib 4 above/);
 p.bars[2].low=92;assert.equal((await p.ask('compare fib 50% with support 1')).ok,false);
 assert.equal((await p.ask('compare fib 50% with demand')).ok,false);
});
test('stale queued questions cannot retarget a deleted drawing or revised preview',async()=>{
 const p=await prepare();const step=p.plan('compare fib 50% to support');await p.ok('undo Saturn drawing');
 assert.equal((await tasks.run(step,p.env)).ok,false);
 await p.ok('draw fib from support 2 to resistance 2');const next=p.plan('compare fib 50% to supply');
 await p.ok('reverse fib');assert.equal((await tasks.run(next,p.env)).ok,false);
});
test('follow-up expiry and switched panels suppress stale answers',async()=>{
 const p=await prepare();await p.ok('compare fib 50% to supply');p.env.now=()=>61000;
 assert.equal((await p.ask('and 38.2%')).ok,false);p.state.activeChart=1;
 assert.equal((await p.ask('compare fib 50% to support')).ok,false);
});
test('a newer zone preview keeps its own conversational topic',async()=>{
 const p=await prepare();await p.ok('compare fib 50% to supply');
 await p.ok('mark supply and demand zones over the last 21 candles');await p.ok('why supply there?');
 assert.match(await p.ok('what about demand?'),/demand 94 to 100.*Pivot/);
});
test('follow-up about a support rank stays on the unapproved Fibonacci comparison',async()=>{
 const p=await page();
 await p.ok('draw Fibonacci retracement from marked support 2 to resistance 1');
 await p.ok('compare Fibonacci 38.2% with resistance 1');
 const q='what about support 1?';
 const steps=tasks.setupReviewTurn(q,p.env)||p.plan(q);
 assert.equal(steps[0].kind,'fibCompare');
 assert.match((await tasks.run(steps,p.env)).text,/4\.18/);
 assert.match(await p.ok('show fib levels'),/100\.18/);
});
