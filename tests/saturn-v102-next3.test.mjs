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
async function study(prices){
 const p=page(prices);await p.ok(cmd);return p;
}
test('first crossing gives consecutive timestamped prices and signed evidence',async()=>{
 const p=await study();
 assert.match(await p.ok('explain the first smoothed RSI crossover'),/Crossover 1 of 2.*above to below.*fell by 2.*\nPrior side .*22:16:20 .*close input 12, RSI 75, average 62.5, difference 12.5.*\nCross .*22:17:20 .*close input 10, RSI 37.5, average 56.25, difference -18.75/);
 assert.equal(p.layers.length,0);
});
test('summary selects last verified crossing for explanation',async()=>{
 const p=await study();await p.ok('show RSI crossings');
 assert.match(await p.ok('explain that crossover'),/Crossover 2 of 2.*below to above.*rose by 2.*\n.*input 10.*\n.*input 12, RSI 68.75, average 53.125/);
});
test('numbered navigation and failed lookup retain selection',async()=>{
 const p=await study();await p.ok('show RSI crossover 2');
 assert.match(await p.ok('previous crossover'),/Crossover 1 of 2/);
 assert.equal((await p.ask('previous crossover')).ok,false);
 assert.match(await p.ok('next crossing'),/Crossover 2 of 2/);
 assert.equal((await p.ask('show RSI crossover 0')).ok,false);
});
test('direction filter preserves chronological numbering',async()=>{
 const p=await study([10,12,10,12,10,12,10,12]);
 assert.match(await p.ok('show first upward RSI cross'),/Crossover 2 of 4.*below to above/);
 assert.match(await p.ok('show latest RSI crossover below its average'),/Crossover 3 of 4.*above to below/);
});
test('intervening tie explicitly displayed once with equal RSI and average',async()=>{
 const p=await study([10,12,10,12,12,10]);
 assert.match(await p.ok('explain latest RSI crossover'),/1 side change.*1 intervening tie.*\n.*\n.*input 12, RSI 75, average 75.*equal.*\nCross .*below/);
});
test('touch and return to original side and flat history produce no crossover',async()=>{
 for(const prices of [[10,12,10,12,12,14],[10,10,10,10,10,10]]){
  const p=await study(prices);assert.match(await p.ok('show RSI crossings'),/0 side changes/);
  assert.equal((await p.ask('explain latest RSI crossover')).ok,false);
 }
});
test('gap skips transition across it but allows a new consecutive pair',async()=>{
 const p=page();for(const b of p.bars.slice(4))b.time+=60;await p.ok(cmd);
 assert.match(await p.ok('show RSI crossings'),/1 side change.*1 interval break.*Latest RSI move above/);
 assert.equal((await p.ask('show 2 samples before the cross')).ok,false);
 assert.match(await p.ok('show 1 sample before the cross'),/Prior side/);
});
test('gap during equality breaks the chain of evidence',async()=>{
 const p=page([10,12,10,12,12,10]);for(const b of p.bars.slice(4))b.time+=60;
 await p.ok(cmd);assert.match(await p.ok('last RSI crossover'),/0 side changes.*1 interval break/);
});
test('bounded before and after context never borrows the forming price',async()=>{
 const p=await study();await p.ok('show first RSI cross');
 const text=await p.ok('show 1 bar around that crossover');
 assert.equal((text.match(/close input/g)||[]).length,3);assert.doesNotMatch(text,/999/);
 assert.equal((await p.ask('show 2 bars after the crossover')).ok,false);
 assert.equal((await p.ask('show 6 samples before the crossover')).ok,false);
});
test('exact fractional source inputs, including composite prices',async()=>{
 const p=page([10,12,10,12.125,10.025,12]);await p.ok(cmd);
 assert.match(await p.ok('show first RSI crossing'),/fell by 2.1.*\n.*input 12.125.*\n.*input 10.025/);
 await p.ok('use typical price');const text=await p.ok('explain first RSI crossover');
 assert.ok(text.includes('hlc3 input '+(20+5+12.125)/3));
});
test('long same-side history reported and equal blocks bounded',async()=>{
 const p=await study([10,12,10,12,14,16,...Array(8).fill(16),10]);
 assert.match(await p.ok('inspect first RSI crossover'),/3 same-side readings and 8 intervening ties.*\n.*\n.*\n.*\n4 more equal readings omitted/);
});
test('edits clear the selected crossing and queued navigation cannot drift',async()=>{
 const p=await study();await p.ok('show first RSI crossover');const queued=p.plan('next crossover');
 await p.ok('use EMA 2');assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.equal((await p.ask('explain that cross')).ok,false);
 assert.match(await p.ok('explain first RSI crossover'),/EMA 2.*Crossover 1/);
});
test('prior price revisions require refresh and a new selection',async()=>{
 const p=await study();await p.ok('show RSI crossings');p.bars[1].close=13;
 assert.match((await p.ask('explain that crossover')).text,/refresh smoothed RSI/);
 await p.ok('refresh smoothed RSI');assert.equal((await p.ask('show the RSI inputs')).ok,false);
});
