import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='show a custom 2-period moving average of RSI 2 on close';
function page(prices=[10,12,10,12,10,12]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
const compare='compare RSI presets Fast and Slow';
async function pair(opens=[10,12,10,12,10,9],second='SMA 2 of RSI 2 on open'){
 const p=page();opens.forEach((v,i)=>p.bars[i].open=v);
 await p.ok(cmd);await p.ok('save RSI as Fast');await p.ok(second);await p.ok('save RSI as Slow');
 return p;
}
test('shared clock and separate sources expose agreement and disagreement',async()=>{
 const p=await pair(),text=await p.ok(compare);
 assert.match(text,/6 completed candles, 3 shared readings.*2 same side, 1 opposite sides, 0 tied/);
 assert.match(text,/Fast .*on close .*input 12, RSI 68.75, average 53.125 \(above\)/);
 assert.match(text,/Slow .*on open .*input 9, .*below/);assert.doesNotMatch(text,/999/);
});
test('latest matching and opposing evidence has both historical prices',async()=>{
 const p=await pair();await p.ok(compare);
 assert.match(await p.ok('when did they last agree?'),/Last agreement .*22:17:20\nFast .*input 10.*below.*\nSlow .*input 10.*below/);
 assert.match(await p.ok('when did they last disagree?'),/Last disagreement .*22:18:20\nFast .*input 12.*above.*\nSlow .*input 9.*below/);
});
test('crossing timings include direction and both source prices',async()=>{
 const p=await pair();await p.ok(compare);const text=await p.ok('which crossed first?');
 assert.match(text,/Fast .*Latest above at .*22:18:20 .*close input 10 .*to 12/);
 assert.match(text,/Slow .*Latest below at .*22:17:20 .*open input 12 .*to 10/);
 assert.match(text,/Slow crossed earlier by 1 completed bar/);
});
test('simultaneous latest crossings never claim intrabar order',async()=>{
 const p=await pair([10,12,10,12,10,12]);assert.match(await p.ok(compare),/same candle. Intrabar order is unknown/);
 assert.match(await p.ok('show the last disagreement'),/No opposite-side reading/);
});
test('ties are separate and a missing crossing cannot establish timing',async()=>{
 const p=await pair([]);assert.match(await p.ok(compare),/0 same side, 0 opposite sides, 3 tied.*\n.*\n.*\n.*equal.*\n.*\nSlow .*no verified crossing.*\nBoth latest crossings/);
 assert.match(await p.ok('show the last agreement'),/No same-side reading/);
});
test('different warmups share only overlapping timestamps without reseeding',async()=>{
 const p=await pair([],'EMA 3 of RSI 2');const text=await p.ok(compare);
 assert.match(text,/2 shared readings from .*22:17:20/);assert.match(text,/Fast .*average 53.125/);
 const seed=(50+75+37.5)/3;
 assert.ok(text.includes('Slow • EMA 3 of Wilder RSI 2 on close • input 12, RSI 68.75, average '+((seed+68.75)/2).toFixed(6)));
});
test('short window excludes older crossings and rejects excess length',async()=>{
 const p=await pair();assert.match(await p.ok(compare+' over the last 2 bars'),/2 shared readings.*\n.*\n.*\n.*\n.*\nSlow .*no verified crossing/);
 assert.equal((await p.ask('compare them over the last 4 bars')).ok,false);
 assert.match(await p.ok('what about the last 3 readings'),/Slow crossed earlier/);
});
test('gap blocks a crossover even when sides change',async()=>{
 const p=await pair();p.bars[5].time+=60;p.bars[6].time+=60;
 const text=await p.ok(compare);assert.match(text,/1 interval break/);assert.match(text,/Fast .*Latest below at .*22:17:20/);
});
test('saved names with conjunctions resolve as whole names, ambiguous splits refused',async()=>{
 const p=await pair();await p.ok('save RSI as Fast and Slow');await p.ok('save RSI as Third');
 assert.match(await p.ok('compare RSI presets Fast and Slow and Third'),/Fast and Slow .*SMA/);
 await p.ok('save RSI as Slow and Third');
 for(const q of ['Fast and Slow and Third','Fast vs Fast','Fast vs Missing'])assert.equal((await p.ask('compare RSI presets '+q)).ok,false);
});
test('forming ticks ignored, revised closes require refresh and queued sample fails',async()=>{
 const p=await pair();await p.ok(compare);p.bars.at(-1).close=500;await p.ok('show both inputs');
 const queued=p.plan(compare);p.bars.at(-2).close=11;assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.equal((await p.ask('compare their crossings')).ok,false);
 assert.match(await p.ok('refresh RSI comparison'),/Fast .*input 11/);
});
test('rename invalidates discussion and queued comparison',async()=>{
 const p=await pair();await p.ok(compare);const step=p.plan(compare);await p.ok('rename RSI preset Slow to Other');
 assert.equal((await tasks.run(step,p.env)).ok,false);assert.equal((await p.ask('show both inputs')).ok,false);
});
test('expired, wrong panel and broken data cannot support comparison',async()=>{
 const p=await pair();await p.ok(compare);p.env.now=()=>61000;
 assert.equal((await p.ask('show both inputs')).ok,false);await p.ok(compare);p.state.activeChart=1;
 assert.equal((await p.ask('which crossed first')).ok,false);p.bars[1].time=p.bars[0].time;
 assert.equal((await p.ask(compare)).ok,false);
});
test('read-only comparison preserves active settings and selection',async()=>{
 const p=await pair();await p.ok('use WMA 2');await p.ok('show RSI crossings');
 await p.ok(compare);assert.match(await p.ok('explain that crossover'),/WMA 2 of Wilder RSI 2 on open/);
 assert.equal(p.layers.length,0);
});
