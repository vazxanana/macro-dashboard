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
const lag='band breaks within 4 bars after each moving average cross';
const reverse='crosses within 9 bars after each break';
async function rare(){return ready(prices,true,'plot EMA 8 minus EMA 9');}
test('ordered report excludes same candle and uses first later hit',async()=>{
 const p=await ready();const layers=p.layers.slice();assert.match(await p.ok(lag),/cross then break.*Same-bar coincidences excluded .*4.*4 starts, 3 matched.*1 unresolved.*min 3, median 3, max 3/);assert.deepEqual(p.layers,layers);
});
test('reverse order changes the start population',async()=>{
 const p=await ready();await p.ok(lag);assert.match(await p.ok('reverse the order'),/break then cross.*5 starts, 4 matched/);
});
test('inclusive end and adjacent nonoverlapping windows',async()=>{
 const p=await ready();assert.match(await p.ok('how soon after a band break did the moving average cross occur within 3 bars'),/4 matched.*windows .*0.*after 3 bars/);
});
test('short horizon separates completed misses and unresolved tails',async()=>{
 const p=await ready();await p.ok(lag);assert.match(await p.ok('within 2 bars instead'),/0 matched, 3 fully observed misses, 1 unresolved.*No measured delay/);
 assert.match(await p.ok('first miss'),/22:19:20 UTC.*Observed 2 of 2 bars through .*22:21:20/);
 assert.match(await p.ok('latest unresolved'),/22:28:20 UTC.*Observed 1 of 2/);
});
test('zero later observations exclude the forming bar',async()=>{
 const p=await ready(prices.slice(0,-1));await p.ok(lag);assert.match(await p.ok('last unresolved'),/Observed 0 of 4/);
});
test('earliest matching direction skips intervening opposite events',async()=>{
 const p=await ready();await p.ok(lag);await p.ok('within 6 bars');
 assert.match(await p.ok('same direction only'),/2 matched.*median 6/);
 assert.match(await p.ok('only opposite direction'),/3 matched.*median 3/);
});
test('start filter uses originating break side',async()=>{
 const p=await ready();await p.ok(reverse);assert.match(await p.ok('only up starts'),/up starts.*3 starts, 2 matched/);assert.match(await p.ok('down starts'),/2 starts, 2 matched/);
});
test('overlap discloses shared target and distribution of independent delays',async()=>{
 const p=await rare();assert.match(await p.ok(reverse),/3 starts, 3 matched.*windows .*2.*shared event .*2.*min 1, median 4, max 7.*Shared by 3 starts/);
});
test('unique allocation uses earliest eligible origin and flags already assigned candidates',async()=>{
 const p=await rare();await p.ok(reverse);assert.match(await p.ok('one-to-one matching'),/1 matched.*2 unresolved.*assigned candidates .*2.*after 7 bars/);
 assert.match(await p.ok('first unresolved'),/Eligible events already assigned/);
 assert.match(await p.ok('allow reuse'),/3 matched/);
});
test('unique matching recalculates when horizon shrinks',async()=>{
 const p=await rare();await p.ok(reverse);await p.ok('no reuse');assert.match(await p.ok('within 4 bars'),/1 matched, 1 fully observed miss, 1 unresolved.*after 4 bars/);
});
test('navigate matches by start with exact UTC evidence and no wrap',async()=>{
 const p=await ready();await p.ok(lag);assert.match(await p.ok('first delayed match'),/22:19:20 UTC .*down cross, spread -2.831.*22:22:20 UTC .*up break, close 110 beyond 107.455.*180 seconds/);
 assert.equal((await p.ask('previous lag match')).ok,false);assert.match(await p.ok('next lag match'),/Start .*22:22:20/);
});
test('reused target inspection keeps independent origin prices',async()=>{
 const p=await rare();await p.ok(reverse);assert.match(await p.ok('first reused match'),/22:22:20 UTC.*22:29:20 UTC.*420 seconds/);
 assert.match(await p.ok('next reused match'),/22:25:20 UTC.*22:29:20 UTC.*240 seconds/);
});
test('shorter shared history recomputes start baselines',async()=>{
 const p=await ready();await p.ok(lag);assert.match(await p.ok('use last 5 shared bars'),/5 shared.*cross then break.*1 start, 0 matched.*1 unresolved/);
});
test('missing interval resets warmup without spanning gap',async()=>{
 const p=study(prices);p.bars.splice(4,1);for(const q of [band,approve,ma,approve])await p.ok(q);
 assert.match(await p.ok(lag),/10 shared completed readings.*22:20:20 UTC.*after the latest time gap/);
});
test('invalid bounds and same-study ordering refused without losing valid report',async()=>{
 const p=await ready();await p.ok(lag);for(const q of ['within 0 bars','within 301 bars','break after break within 3 bars'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('first lag match'),/bars 1 through 4/);
});
test('approved studies required without consuming pending approval',async()=>{
 const p=await ready(prices,false);await p.ok(compare);const step=p.plan(approve);assert.match((await p.ask(lag)).text,/Approve the average pair/);
 assert.ok((await tasks.run(step,p.env)).ok);await p.ok(lag);
});
test('queued window rechecks timeline, panel, remaining layers and expiry',async()=>{
 for(const change of [p=>p.bars.splice(6,1),p=>p.bars[5].high++,p=>p.state.activeChart++,p=>p.ok('undo Saturn drawing'),p=>p.env.now=()=>31001]){
 const p=await ready();await p.ok(lag);const step=p.plan('reverse order');await change(p);assert.equal((await tasks.run(step,p.env)).ok,false);}
});
test('queued cursor cannot move after revised horizon',async()=>{
 const p=await ready();await p.ok(lag);const step=p.plan('previous lag match');await p.ok('within 1 bar');assert.equal((await tasks.run(step,p.env)).ok,false);
});
test('no cross starts returns no measured delay',async()=>{
 const p=await ready(Array(12).fill(100));assert.match(await p.ok(lag),/0 starts, 0 matched.*0 unresolved.*No measured delay/);
});
test('missing horizon requests explicit bounds',async()=>{
 const p=await ready();assert.match((await p.ask('how soon after a cross did a band break happen')).text,/1 to 300/);
});
