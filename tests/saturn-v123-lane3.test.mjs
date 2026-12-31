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
async function studies(...formulas){
 const p=study(prices);p.bars[5].open=109.5;p.bars[8].open=90.5;p.bars[11].open=109.75;p.bars[14].open=90.75;
 for(const formula of formulas){await p.ok(formula);await p.ok(approve);}
 return p;
}
const envelope='use EMA 3 plus or minus 0.6 ATR 3 for the plan',pair='use EMA 2 minus EMA 3 on close for the plan',resume='resume zone plan',review='review zone plan';
async function saved(...formulas){
 const p=await studies(...formulas);const r=await p.ask(request);assert.equal(r.ok,false);assert.match(r.text,/Zone plan saved/);p.saved=r.text;return p;
}
async function ready(){
 const p=await saved(band);await p.ok(pair);await p.ok(approve);return p;
}
test('missing studies identified before any attachment',async()=>{
 const p=await saved();assert.match(p.saved,/Missing ATR envelope.*Missing moving average cross pair.*Approve each preview separately/);
 assert.equal(p.layers.length,0);assert.equal((await p.ask(approve)).ok,false);
 assert.match(await p.ok(review),/Original request.*watch it for retests/);
});
test('existing envelope retained and pair requested',async()=>{
 const p=await saved(band);assert.match(await p.ok('what is missing?'),/Approved envelope.*EMA 3.*Missing moving average cross pair/);
 assert.equal((await p.ask(envelope)).ok,false);assert.equal(p.layers.length,1);
});
test('existing pair retained when envelope missing',async()=>{
 const p=await saved(ma);assert.match(p.saved,/Missing ATR envelope.*Approved pair.*EMA 2 minus EMA 3/);
 await p.ok(envelope);assert.match(await p.ok(approve),/Both studies verified/);
});
test('individual study approvals advance only to review, then original zone and watch consent',async()=>{
 const p=await saved();assert.match(await p.ok(envelope),/Envelope preview/);assert.equal(p.layers.length,0);
 assert.match(await p.ok(approve),/Zone plan.*Missing moving average cross pair/);assert.equal(p.layers.length,1);
 assert.match(await p.ok(pair),/Average overlay preview/);assert.equal(p.layers.length,1);
 assert.match(await p.ok(approve),/Both studies verified.*resume zone plan/);assert.equal(p.layers.length,2);
 assert.match(await p.ok(resume),/Agreement 1 of 4.*demand marker zone.*Watch proposed for retests/);assert.equal(p.layers.length,2);
 await p.ok(approve);assert.equal(p.layers.length,3);assert.match(await p.ok(list),/No marker/);assert.match(await p.ok('confirm watch'),/Watching demand/);
});
test('edits survive status requests and become approved settings',async()=>{
 const p=await saved();await p.ok(envelope);await p.ok('set multiplier to 0.75');
 assert.match((await p.ask(resume)).text,/Pending.*0.75/);assert.equal((await p.ask(pair)).ok,false);
 assert.match(await p.ok(approve),/Approved envelope.*0.75/);
 await p.ok(pair);await p.ok('set second period to 4');await p.ok(approve);
 assert.match(await p.ok(review),/0.75.*Approved pair.*EMA 2 minus EMA 4/);
});
test('invalid inputs do not consume plan',async()=>{
 const p=await saved();assert.equal((await p.ask('use EMA 1 plus or minus 0 ATR 1 for the plan')).ok,false);
 assert.match(await p.ok('next study'),/Missing ATR envelope/);await p.ok(envelope);
});
test('cancel a study preview and retry with native settings',async()=>{
 const p=await saved();await p.ok(envelope);await p.ok('cancel bands');await p.ok(band);await p.ok(approve);
 assert.match(await p.ok(review),/Missing moving average cross pair/);
});
test('plan cancellation preserves user preview, suppresses stale resume',async()=>{
 const p=await saved();await p.ok(envelope);const queued=p.plan(resume);await p.ok('cancel zone plan');
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.doesNotMatch(await p.ok(approve),/Zone plan/);
 assert.equal(p.layers.length,1);assert.equal((await p.ask(resume)).ok,false);
});
test('conflicting envelopes require explicit formula choice',async()=>{
 const p=await saved('plot EMA 3 ± 1 ATR 3',band,ma);assert.match(p.saved,/Choose one envelope.*1 EMA.*2 EMA/);
 assert.equal((await p.ask(resume)).ok,false);assert.equal((await p.ask('choose envelope 9 for the plan')).ok,false);
 await p.ok('choose envelope 2 for the plan');assert.match(await p.ok(resume),/0.6 .*Wilder ATR/);
});
test('conflicting pairs retain explicit choice',async()=>{
 const p=await saved(band,ma,'plot EMA 2 minus EMA 4');assert.match(p.saved,/Choose one pair/);
 assert.match(await p.ok('choose pair 1 for the plan'),/Approved pair.*EMA 2 minus EMA 3/);
 assert.match(await p.ok(resume),/EMA 2 minus EMA 3/);
});
test('hidden source diagnosed and deliberately reused',async()=>{
 const p=await studies(band,ma);await p.ok('isolate drawing 1');assert.match((await p.ask(request)).text,/study type is hidden/);
 await p.ok('show all my drawings');assert.equal((await p.ask(resume)).ok,false);
 await p.ok('choose pair 1 for the plan');await p.ok(resume);
});
test('deleted approved layer cannot silently rebind',async()=>{
 const p=await ready();await p.ok('undo Saturn drawing');assert.match((await p.ask(resume)).text,/hidden or removed/);
});
test('queued numerical choice invalidated by layer changes',async()=>{
 const p=await saved(band,ma,'plot EMA 2 minus EMA 4');const steps=p.plan('choose pair 1 for the plan');
 await p.ok('undo Saturn drawing');assert.equal((await tasks.run(steps,p.env)).ok,false);
});
test('changed completed history or original panel blocks resumption',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>append(p,90),p=>p.bars[5].open++,p=>p.cx.replay=()=>true,p=>p.env.now=()=>301000]){
 const p=await ready();change(p);assert.equal((await p.ask(resume)).ok,false);assert.equal(p.layers.length,2);}
});
test('live forming close is excluded, ready plan consumed once',async()=>{
 const p=await ready();p.bars.at(-1).close=85;await p.ok(resume);assert.equal((await p.ask(resume)).ok,false);assert.equal(p.layers.length,2);
});
test('original side rank and no-watch preference restored',async()=>{
 const p=await studies(ma);await p.ask('find second last down agreement then preview a supply zone');await p.ok(envelope);await p.ok(approve);
 assert.match(await p.ok('continue agreement plan'),/Agreement 2 of 2.*22:19:20 UTC.*supply marker zone.*No watch planned/);
});
test('different original study samples cannot be combined',async()=>{
 const p=await studies(band);append(p,110);await p.ask(request);await p.ok(pair);await p.ok(approve);
 assert.match((await p.ask(resume)).text,/do not share verified history/);
});
test('a pending edited study remains intact when saving a new request',async()=>{
 const p=await studies();await p.ok(band);await p.ok('set multiplier to 0.75');
 assert.match((await p.ask(request)).text,/Pending study preserved.*0.75/);assert.equal(p.layers.length,0);
 assert.match(await p.ok(approve),/Approved envelope.*0.75.*Missing moving average/);
});
test('incompatible direction resolved before requesting study setup',async()=>{
 const p=await studies();assert.match((await p.ask('find last up agreement then propose a supply zone')).text,/Choose one direction/);
 assert.equal((await p.ask(review)).ok,false);
});
