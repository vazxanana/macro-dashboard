import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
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
const approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
const band='plot EMA 3 ± 0.6 ATR 3',ma='plot EMA 2 minus EMA 3';
const prices=[100,100,100,110,110,110,90,90,90,110,110,110,90,90,90,110,110];
const rule='create a custom joint indicator for agreements';
function append(p,close){
 const b=p.bars.at(-1);Object.assign(b,{close,open:close,high:close+1,low:close-1});p.bars.push({...b,time:b.time+60,high:999,close:999});
}
const demand='mark demand from that joint marker',supply='preview supply at the selected marker';
async function zone(xs=prices.slice(0,12),choose='first up joint marker',change=()=>{}){
 const p=study(xs);p.bars[5].open=109.5;p.bars[8].open=90.5;change(p);
 for(const q of [band,approve,ma,approve,rule,approve,choose])await p.ok(q);
 return p;
}
function add(p,open,high,low,close){append(p,close);Object.assign(p.bars.at(-2),{open,high,low,close});}
const watch='watch demand marker zone',reviewZone='review marker zone watch',list='list marker zone watches';
const poll=p=>tasks.pollZoneWatch(p.env);
async function approved(){
 const p=await zone();await p.ok(demand);await p.ok(approve);return p;
}
async function watching(command=watch){
 const p=await approved();await p.ok(command);return p;
}
test('opt in after approval only, baseline excludes existing retests',async()=>{
 const p=await zone();await p.ok(demand);assert.equal((await p.ask(watch)).ok,false);
 await p.ok(approve);append(p,90);assert.equal(poll(p),'');
 assert.match(await p.ok(watch),/Watching demand 89 to 90.5.*22:25:20 UTC.*No background notifications/);
 assert.match(await p.ok(reviewZone),/No new/);
});
test('automatic checks and explicit reviews have independent cursors',async()=>{
 const p=await watching();append(p,90);
 assert.match(poll(p),/22:25:20 UTC • First retest.*high 91, low 89, close 90/);
 assert.equal(poll(p),'');
 assert.match(await p.ok('what changed in the marker zone since last seen?'),/First retest/);
 assert.match(await p.ok(reviewZone),/No new/);
});
test('consecutive contacts coalesce across checks and separation resets',async()=>{
 const p=await watching();append(p,90);assert.match(await p.ok(reviewZone),/First retest/);
 append(p,90);assert.equal(poll(p),'');append(p,110);append(p,90);
 assert.match(poll(p),/Retest 2/);
});
test('wick through both edges and equality close keep watch active',async()=>{
 const p=await watching();add(p,95,97,88,89);
 assert.match(poll(p),/wick breach only.*intrabar order unknown/);
 assert.match(await p.ok(list),/watching/);
});
test('gap through demand ends checks without inferred retest',async()=>{
 const p=await watching();append(p,85);append(p,90);
 assert.match(poll(p),/Close invalidation 85 beyond 89 without observed contact.*ended/);
 assert.equal(poll(p),'');assert.doesNotMatch(await p.ok(reviewZone),/retest/i);
 assert.match(await p.ok(list),/ended/);
});
test('supply close above upper edge ends watch on same candle as contact',async()=>{
 const p=await zone(prices.slice(0,9),'first down joint marker');await p.ok(supply);await p.ok(approve);
 await p.ok('watch supply marker zone');append(p,112);
 assert.match(poll(p),/First retest.*Close invalidation 112 beyond 111/);
});
test('invalidation filter ignores visits and still halts',async()=>{
 const p=await watching('watch marker zone for close invalidations only');append(p,90);assert.equal(poll(p),'');
 append(p,87);assert.match(poll(p),/Close invalidation/);
});
test('duplicate registration retains unseen evidence and one subscription',async()=>{
 const p=await watching();append(p,90);assert.match(await p.ok(watch),/Already registered/);
 assert.equal((poll(p).match(/First retest/g)||[]).length,1);
});
test('pause accumulates completed changes and resume consumes them',async()=>{
 const p=await watching();await p.ok('pause marker zone watch');append(p,90);assert.equal(poll(p),'');
 assert.match(await p.ok('resume marker zone watch'),/First retest/);assert.equal(poll(p),'');
});
test('stop preserves the drawing',async()=>{
 const p=await watching();await p.ok('stop marker zone watch');append(p,90);assert.equal(poll(p),'');
 assert.equal(p.layers.length,4);assert.match(await p.ok(list),/No marker/);
});
test('undo detaches watch',async()=>{
 const p=await watching();await p.ok('undo Saturn drawing');append(p,90);assert.equal(poll(p),'');assert.match(await p.ok(list),/No marker/);
});
test('hidden layers suppress checks until shown',async()=>{
 const p=await watching();await p.ok('isolate drawing 1');append(p,90);assert.equal(poll(p),'');
 assert.match(await p.ok(list),/hidden/);assert.equal((await p.ask(reviewZone)).ok,false);
 await p.ok('show all my drawings');assert.match(poll(p),/First retest/);
});
test('forming candle, replay and panel switches do not consume events',async()=>{
 const p=await watching();p.bars.at(-1).close=85;assert.equal(poll(p),'');
 append(p,90);p.state.activeChart=1;assert.equal(poll(p),'');p.state.activeChart=2;
 p.cx.replay=()=>true;assert.equal(poll(p),'');p.cx.replay=()=>false;assert.match(poll(p),/First retest/);
});
test('stale request refuses queued opt-in',async()=>{
 const p=await approved(),plan=p.plan(watch);append(p,90);assert.equal((await tasks.run(plan,p.env)).ok,false);
 assert.match(await p.ok(list),/No marker/);
});
test('corrected checked candles halt once',async()=>{
 const p=await watching();append(p,110);assert.equal(poll(p),'');p.bars.at(-2).high++;
 assert.match(poll(p),/Watch halted/);assert.equal(poll(p),'');assert.equal((await p.ask(reviewZone)).ok,false);
});
test('already invalidated history cannot be enrolled',async()=>{
 const p=await approved();append(p,85);assert.match((await p.ask(watch)).text,/Already invalidated/);
});
test('missing intervals halt instead of inferring visits',async()=>{
 const p=await watching();append(p,110);p.bars.at(-1).time+=60;append(p,90);
 assert.match(poll(p),/Watch halted/);
});
test('approval advertises optional watch and cleanup removes it',async()=>{
 const p=await zone();await p.ok(demand);assert.match(await p.ok(approve),/watch demand marker zone/);
 await p.ok('watch marker zone 1');assert.match(await p.ok(list),/#1 demand/);
 tasks.clearDrawings(p.env);append(p,90);assert.equal(poll(p),'');assert.match(await p.ok(list),/No marker/);
});
test('chart feed mismatch suspends checks until original symbol returns',async()=>{
 const p=await watching();append(p,90);p.cx.market=()=>'other';assert.equal(poll(p),'');
 assert.equal((await p.ask(reviewZone)).ok,false);p.cx.market=()=>p.state.market;assert.match(poll(p),/First retest/);
});
test('late review discloses truncation and keeps the newest events',async()=>{
 const p=await watching();for(let i=0;i<9;i++){append(p,90);append(p,110);}
 const text=await p.ok(reviewZone);assert.match(text,/Latest 8 of 9/);assert.match(text,/Retest 9/);assert.equal(poll(p),'');
});
