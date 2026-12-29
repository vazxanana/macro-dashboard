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


test('different denominators for shared events, crosses and breaks',async()=>{
 const p=await ready();await p.ok(compare);
 const r=await p.ok('How often did they agree?');
 assert.match(r,/4\/5 event candles \(80%\), 4\/4 crosses \(100%\), 4\/5 breaks/);
 assert.equal(p.layers.length,2);
});
test('equal transition windows include the boundary event without double counting',async()=>{
 const p=await ready();await p.ok(compare);
 const r=await p.ok('Are they agreeing more often?');
 assert.match(r,/7 completed transitions.*2\/3 event candles.*2\/2 event candles.*higher/);
 await p.ok('use last 14 bars');assert.match(await p.ok('compare agreement by half'),/6 completed transitions.*Middle transition excluded/);
});
test('one-off navigation and persistent filters remain independent after rate review',async()=>{
 const p=await ready();await p.ok(compare);await p.ok('only up matches');await p.ok('first down agreement');
 assert.match(await p.ok('what share of crosses agreed'),/up directions.*2\/3 event candles/);
 assert.match(await p.ok('next agreement'),/down cross/);
});
test('missing activity is not a zero or a trend',async()=>{
 const p=await ready(prices.map(()=>100));await p.ok(compare);
 assert.match(await p.ok('compare the first and second halves'),/no event candles, no crosses, no breaks.*Cannot compare/);
});
test('ordered signals require explicit return to same-bar analysis',async()=>{
 const p=await ready();await p.ok(compare);await p.ok('band breaks within 4 bars after each moving average cross');
 assert.match((await p.ask('agreement rate')).text,/Reset joint filters/);
 assert.match(await p.ok('within 2 bars instead'),/fully observed misses/);
});
