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
const request='find the last agreement then propose a matching supply or demand zone and watch it for retests';
const list='list marker zone watches';
async function studies(){
 const p=study(prices);p.bars[5].open=109.5;p.bars[8].open=90.5;p.bars[11].open=109.75;p.bars[14].open=90.75;
 for(const q of [band,approve,ma,approve])await p.ok(q);
 return p;
}
const plain='find last agreement and mark the matching zone';
async function preview(cmd=request){const p=await studies();await p.ok(cmd);return p;}
async function drawn(){const p=await preview();await p.ok(approve);return p;}
test('single jointStudy route previews from the two approved studies without attaching',async()=>{
 const p=await studies();const steps=p.plan(request);assert.equal(steps.length,1);assert.equal(steps[0].kind,'jointStudy');
 const s=await p.ok(request);assert.match(s,/Agreement 1 of 4.*22:28:20 UTC.*demand marker zone 89 to 90.75.*Watch proposed for retests/);
 assert.equal(p.layers.length,2);assert.equal((await p.ask('confirm watch')).ok,false);assert.equal(p.layers.length,2);
});
test('criteria explains aligned spread, envelope and origin candle',async()=>{
 const p=await preview();assert.match(await p.ok('why that agreement?'),/EMA 3.*Wilder ATR 3.*EMA 2 minus EMA 3.*Spread -1.509.*to 2.459.*up cross and upper break.*110 beyond 107.68.*opposing down candle.*22:27:20 UTC.*below 89/);
});
test('direction correction recomputes supply and keeps watch intent',async()=>{
 const p=await preview();assert.match(await p.ok('use down instead'),/Agreement 1 of 2.*22:25:20 UTC.*down cross and lower break.*supply marker zone 109.75 to 111.*Watch proposed for retests/);
 assert.match(await p.ok(approve),/supply marker zone 109.75 to 111/);
});
test('rank traversal respects the direction pool and keeps the last valid choice on failure',async()=>{
 const p=await preview();await p.ok('switch to demand');assert.match(await p.ok('use the previous one'),/Agreement 2 of 2.*22:22:20 UTC/);
 assert.equal((await p.ask('use previous agreement')).ok,false);assert.match(await p.ok('show plan'),/Agreement 2 of 2/);
 assert.match(await p.ok('use next agreement'),/Agreement 1 of 2.*22:28:20/);
});
test('specific side in request filters before ranking',async()=>{
 const p=await studies();assert.match(await p.ok('find the second most recent agreement, preview a supply zone'),/Agreement 2 of 2.*22:19:20 UTC.*supply marker zone 109.5/);
});
test('contradictory directions require clarification',async()=>{
 const p=await studies();assert.match((await p.ask('find last up agreement then propose a supply zone')).text,/Choose one direction/);
 assert.equal((await p.ask(approve)).ok,false);
});
test('drawing approval offers but does not enable monitoring',async()=>{
 const p=await preview();assert.match(await p.ok(approve),/Start the proposed watch for retests.*confirm watch.*skip watch/);
 assert.equal(p.layers.length,3);assert.match(await p.ok(list),/No marker/);append(p,90);assert.equal(tasks.pollZoneWatch(p.env),'');
});
test('confirmed watch tracks exact approved zone and undo removes both',async()=>{
 const p=await drawn();assert.match(await p.ok('confirm watch'),/Watching demand 89 to 90.75.*retests/);
 append(p,90);assert.match(tasks.pollZoneWatch(p.env),/First retest/);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,2);assert.match(await p.ok(list),/No marker/);
});
test('declining retains drawing',async()=>{
 const p=await drawn();assert.match(await p.ok('skip watch'),/Skipped/);assert.equal(p.layers.length,3);assert.match(await p.ok(list),/No marker/);
});
test('optional filter added in conversation ignores ordinary contacts',async()=>{
 const p=await preview(plain);assert.match(await p.ok('add a watch for invalidations'),/Watch proposed for invalidations/);
 await p.ok(approve);await p.ok('confirm watch');append(p,90);assert.equal(tasks.pollZoneWatch(p.env),'');
 append(p,86);assert.match(tasks.pollZoneWatch(p.env),/Close invalidation/);
});
test('remove watch before approval',async()=>{
 const p=await preview();assert.match(await p.ok('remove the watch'),/No watch planned/);
 assert.doesNotMatch(await p.ok(approve),/confirm watch/);
});
test('boundary edit carries plan and approved watch uses revised bounds',async()=>{
 const p=await preview();await p.ok('full candle');assert.match(await p.ok('show criteria'),/89 to 91/);
 await p.ok(approve);assert.match(await p.ok('confirm watch'),/89 to 91/);
});
test('stale preview cannot attach after new close',async()=>{
 const p=await preview();append(p,100);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);
});
test('queued watch cannot cross panel, sample or expiration',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>append(p,100),p=>p.env.now=()=>32000]){
 const p=await drawn();const steps=p.plan('confirm watch');change(p);assert.equal((await tasks.run(steps,p.env)).ok,false);}
});
test('deleted target never arms another layer',async()=>{
 const p=await drawn();await p.ok('undo Saturn drawing');assert.equal((await p.ask('confirm watch')).ok,false);
});
test('missing approved source and hidden studies are rejected',async()=>{
 const p=await studies();await p.ok('isolate drawing 1');assert.equal((await p.ask(request)).ok,false);
 await p.ok('show all my drawings');await p.ok('undo Saturn drawing');assert.equal((await p.ask(request)).ok,false);
});
test('historical invalidation prevents suggesting a watch but allows review',async()=>{
 const p=await studies();append(p,88);const cmd='find last up agreement and preview a demand zone';
 assert.match((await p.ask(cmd+' and watch it')).text,/Already invalidated/);assert.match(await p.ok(cmd),/Invalidated at/);
});
test('optional watch phrasing proposes both events without activation',async()=>{
 const p=await studies();assert.match(await p.ok('find the last agreement then propose the matching supply/demand zone with an optional watch'),/Watch proposed for both/);
 await p.ok('cancel level preview');assert.equal(p.layers.length,2);assert.match(await p.ok(list),/No marker/);
});
