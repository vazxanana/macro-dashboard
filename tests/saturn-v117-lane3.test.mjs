import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='preview a custom SMA 2 minus SMA 3 on close with SMA 2 signal';
const marks='mark spread signal crossings';
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
const pair='create a custom volatility envelope using EMA 3 plus or minus 1.5 times ATR 3 on close',approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
const compare='compare ATR envelope with moving average crosses',band='plot EMA 3 ± 0.6 ATR 3',ma='plot EMA 2 minus EMA 3';
const prices=[100,100,100,110,110,110,90,90,90,110,110,110,90,90,90,110,110];
async function ready(xs=prices,approvePair=true,formula=ma,channel=band){
 const p=study(xs);await p.ok(channel);await p.ok(approve);await p.ok(formula);if(approvePair)await p.ok(approve);return p;
}
test('exact completed overlap excludes live candle and leaves both layers unchanged',async()=>{
 const p=await ready();const layers=p.layers.slice();const text=await p.ok(compare);
 assert.match(text,/15 shared completed readings.*22:15:20 UTC.*22:29:20 UTC.*agreements 4, conflicts 0, cross only 0, break only 1/);
 assert.deepEqual(p.layers,layers);assert.doesNotMatch(text,/close 999/i);
});
test('first confirmed downward agreement shows both lines, earlier spread and lower bound',async()=>{
 const p=await ready();await p.ok('when did the moving average cross and band break agree');
 assert.match(await p.ok('first down agreement'),/22:19:20 UTC.*down cross from spread 0.87962.*22:18:20 UTC.*first 96.543.*second 99.375.*Close 90.*lower break/);
});
test('selected reentry uses observed close and time',async()=>{
 const p=await ready();await p.ok(compare);assert.match(await p.ok('did it reenter'),/22:28:20 UTC.*Returned .*22:29:20 UTC after 1 completed bar at 110/);
});
test('unfinished return remains unresolved',async()=>{
 const p=await ready(prices.slice(0,-1));assert.match(await p.ok(compare),/Still outside at sample end/);
});
test('reversing pair identifies conflicts without labeling them agreement',async()=>{
 const p=await ready(prices,true,'plot EMA 3 minus EMA 2');assert.match(await p.ok(compare),/agreements 0, conflicts 4/);
 assert.match(await p.ok('first conflict'),/up cross .*lower break/);
});
test('wide envelope singles out unconfirmed crosses',async()=>{
 const p=await ready(prices,true,ma,'plot EMA 3 ± 1 ATR 3');assert.match(await p.ok(compare),/cross only 3/);assert.match(await p.ok('latest cross only'),/no new closing break/);
});
test('no implied crossover from initial equality',async()=>{
 const p=await ready();await p.ok(compare);assert.match(await p.ok('first break only'),/22:16:20 UTC .*no line cross/);
});
test('filter and navigate without wrapping or losing the selection',async()=>{
 const p=await ready();await p.ok(compare);assert.match(await p.ok('only up matches'),/agreements 2/);
 assert.match(await p.ok('previous agreement'),/agreement at .*22:22:20/);assert.equal((await p.ask('previous agreement')).ok,false);
 assert.match(await p.ok('next match'),/agreement at .*22:28:20/);
});
test('exact date request rejects non-event and keeps earlier selection',async()=>{
 const p=await ready();await p.ok(compare);await p.ok('inspect at 2023-11-14 22:19 UTC');
 assert.equal((await p.ask('inspect at 2023-11-14 22:20 UTC')).ok,false);
 assert.match(await p.ok('show joint evidence'),/agreement at .*22:19:20/);
});
test('shared window rebaselines both events and reset restores history',async()=>{
 const p=await ready();await p.ok(compare);assert.match(await p.ok('use last 2 bars'),/agreements 0.*break only 0/);
 assert.equal((await p.ask('use last 16 bars')).ok,false);assert.match(await p.ok('reset joint filters'),/agreements 4/);
});
test('preview inspection preserves the pending pair approval and independent undo',async()=>{
 const p=await ready(prices,false);const queued=p.plan(approve);assert.match(await p.ok(compare),/preview EMA 2.*agreements 4/);
 assert.equal(p.layers.length,1);assert.ok((await tasks.run(queued,p.env)).ok);assert.equal(p.layers.length,2);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,1);assert.equal((await p.ask(compare)).ok,false);
});
test('cross study revision requires fresh comparison',async()=>{
 const p=await ready(prices,false);await p.ok(compare);await p.ok('swap the lines');
 assert.equal((await p.ask('first agreement')).ok,false);assert.match(await p.ok(compare),/conflicts 4/);
});
test('multiple approved envelopes require choice and allow explicit switches',async()=>{
 const p=await ready();await p.ok('plot EMA 3 ± 1 ATR 3');await p.ok(approve);
 assert.match((await p.ask(compare)).text,/Number visible envelopes/);
 assert.match(await p.ok('compare envelope 1 with average pair 1'),/agreements 4/);
 assert.match(await p.ok('use envelope 2 instead'),/agreements 1/);
});
test('multiple pairs remain distinct and numbered',async()=>{
 const p=await ready();await p.ok('plot EMA 3 minus EMA 2');await p.ok(approve);
 assert.equal((await p.ask(compare)).ok,false);await p.ok('compare envelope 1 with pair 1');
 assert.match(await p.ok('switch to pair 2'),/conflicts 4/);
});
test('different snapshot end times cannot be combined',async()=>{
 const p=study(prices);await p.ok(band);await p.ok(approve);Object.assign(p.bars.at(-1),{open:100,high:102,low:99,close:101});
 p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});await p.ok(ma);await p.ok(approve);
 assert.match((await p.ask(compare)).text,/identical completed price history/);
});
test('old joint snapshot stays fixed after append but missing or revised evidence blocks',async()=>{
 const p=await ready();p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60});assert.match(await p.ok(compare),/22:29:20 UTC/);
 p.bars[5].high++;assert.equal((await p.ask('first match')).ok,false);p.bars.splice(5,1);assert.equal((await p.ask(compare)).ok,false);
});
test('panel mismatch and replay block comparisons',async()=>{
 const p=await ready();p.state.activeChart=1;assert.equal((await p.ask(compare)).ok,false);
 p.state.activeChart=2;p.cx.replay=()=>true;assert.equal((await p.ask(compare)).ok,false);
});
test('queued navigation and expiry cannot drift',async()=>{
 const p=await ready();await p.ok(compare);const step=p.plan('previous agreement');await p.ok('first agreement');
 assert.equal((await tasks.run(step,p.env)).ok,false);p.env.now=()=>31001;assert.equal((await p.ask('next agreement')).ok,false);
});
test('display marker suppression leaves underlying line data available',async()=>{
 const p=await ready(prices,false);await p.ok('show no crossings');await p.ok('plot last 5 bars');await p.ok(approve);
 assert.match(await p.ok(compare),/5 shared completed readings.*agreements 1.*independent of displayed markers/);
});
test('reverse wording and selected conflict do not assume agreement',async()=>{
 const p=await ready(prices,true,'plot EMA 3 minus EMA 2');await p.ok('compare moving average crosses against the approved ATR band breaks');
 await p.ok('first conflict');assert.match(await p.ok('did they agree'),/conflict at .*22:19:20 UTC.*up cross.*lower break/);
});
