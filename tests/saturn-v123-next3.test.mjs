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
const why='why did that fail?',overlap='check study overlap',repair='revise plan envelope multiplier to 0.65';
async function mismatch(first=band,second=ma){
 const p=await studies(first);append(p,110);await p.ok(second);await p.ok(approve);await p.ask(request);return p;
}
const bad='use EMA 1 ± 0 ATR 3 for the plan',duplicate='use EMA 3 minus EMA 3 on open for the plan';
test('replay simultaneous invalid field evidence after a plan review',async()=>{
 const p=await saved();assert.equal((await p.ask(bad)).ok,false);await p.ok(review);
 assert.match(await p.ok(why),/EMA period 1 must be 2–300.*Multiplier 0 must be 0.01–20/);assert.equal(p.layers.length,0);
});
test('incremental fixes preserve prior corrections and prompt for remaining issue',async()=>{
 const p=await saved();await p.ask(bad);const r=await p.ask('fix EMA period to 3');assert.equal(r.ok,false);
 assert.match(r.text,/Multiplier 0.*fix multiplier/);assert.doesNotMatch(r.text,/EMA period 1/);
 assert.match(await p.ok('fix multiplier to 0.6'),/EMA 3 on close ± 0.6 × Wilder ATR 3/);
 assert.equal(p.layers.length,0);await p.ok(approve);assert.equal(p.layers.length,1);
});
test('insufficient sample has exact need and supply, ATR-only repair',async()=>{
 const p=await saved();await p.ask('use EMA 3 ± 0.6 ATR 23 on high for the plan');
 assert.match(await p.ok(why),/Need 24 consecutive completed bars. Found 17/);
 assert.match(await p.ok('fix ATR period to 4'),/EMA 3 on high ± 0.6 × Wilder ATR 4/);
});
test('unsupported input can be replaced without changing lengths',async()=>{
 const p=await saved(band);await p.ask('use EMA 2 minus EMA 3 on carrots for the plan');
 assert.match(await p.ok(why),/Unsupported source/);assert.match(await p.ok('fix source to hl2'),/EMA 2 minus EMA 3 on hl2/i);
});
test('zero spread explained and method changed independently',async()=>{
 const p=await saved(band);await p.ask(duplicate);assert.match(await p.ok(why),/identical.*spread would stay zero/);
 assert.match(await p.ok('fix first method to DEMA'),/DEMA 3 minus EMA 3 on open/);
});
test('wrong field or malformed value cannot damage a retained pair',async()=>{
 const p=await saved(band);await p.ask(duplicate);
 for(const q of ['fix multiplier to 2','fix second method to unknown','fix second period to apples'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('fix second period to 4'),/EMA 3 minus EMA 4 on open/);
});
test('nested method warmup can be shortened without losing slower line',async()=>{
 const p=await saved(band);await p.ask('use TEMA 10 minus EMA 3 on close for the plan');
 assert.match(await p.ok(why),/Need 29 consecutive completed bars. Found 17/);
 assert.match(await p.ok('fix first period to 3'),/TEMA 3 minus EMA 3 on close/);
});
test('direct mismatched studies save the request and compare actual coverage',async()=>{
 const p=await mismatch();assert.match(await p.ok(review),/Original request.*watch it for retests.*do not share verified history/);
 assert.match(await p.ok(overlap),/22:29:20 UTC.*22:30:20 UTC.*15 common plotted timestamps.*Envelope ends earlier.*No verified combination/);
 assert.equal((await p.ask(resume)).ok,false);assert.equal(p.layers.length,2);
});
test('revised approval retains earlier layer and original watch proposal',async()=>{
 const p=await mismatch();const old=p.layers.slice();assert.match(await p.ok(repair),/Approval adds a separate study/);
 assert.equal((await p.ask(resume)).ok,false);assert.deepEqual(p.layers,old);
 assert.match(await p.ok(approve),/Both studies verified/);assert.deepEqual(p.layers.slice(0,2),old);
 assert.match(await p.ok(resume),/0.65.*demand marker zone.*Watch proposed for retests/);
 await p.ok(approve);assert.match(await p.ok(list),/No marker/);
});
test('older pair can be revised with a second method and preview edit',async()=>{
 const p=await mismatch(ma,band);assert.match(await p.ok(overlap),/Pair ends earlier/);
 assert.match(await p.ok('revise plan pair second method to DEMA'),/EMA 2 minus DEMA 3/);
 await p.ok('set second period to 4');await p.ok(approve);
 assert.match(await p.ok(review),/EMA 2 minus DEMA 4.*Both studies verified/);
});
test('invalid revision corrected then edited before approval',async()=>{
 const p=await mismatch();assert.equal((await p.ask('revise plan envelope multiplier to 25')).ok,false);
 await p.ok('fix multiplier to 0.7');await p.ok('set multiplier to 0.8');await p.ok(approve);
 assert.match(await p.ok(review),/0.8.*Both studies verified/);
});
test('cancel revision preserves old selection and no approval',async()=>{
 const p=await mismatch();await p.ok(repair);await p.ok('cancel bands');
 assert.match(await p.ok(review),/0.6.*do not share verified history/);assert.equal(p.layers.length,2);
});
test('existing compatible combination selected atomically without new layer',async()=>{
 const p=await mismatch();await p.ok('plot EMA 3 ± 0.8 ATR 3');await p.ok(approve);
 assert.match(await p.ok('show compatible studies'),/Verified combinations.*Envelope 2.*pair 1/);
 assert.equal((await p.ask('use envelope 1 and pair 1 for the plan')).ok,false);
 assert.match(await p.ok('use envelope 2 and pair 1 for the plan'),/Both studies verified/);
 assert.match(await p.ok(resume),/0.8.*Watch proposed/);assert.equal(p.layers.length,3);
});
test('equal end times with corrected input prices are not considered compatible',async()=>{
 const p=await studies(band);p.bars[5].open=109.25;await p.ok(ma);await p.ok(approve);await p.ask(request);
 assert.match(await p.ok(overlap),/Matching end times but different input histories.*Original candles changed/);
 assert.equal((await p.ask('use envelope 1 and pair 1 for the plan')).ok,false);
});
test('queued fix cannot replace a newer correction',async()=>{
 const p=await saved();await p.ask(bad);const queued=p.plan('fix multiplier to 0.6');await p.ask('fix EMA period to 4');
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.match(await p.ok('fix multiplier to 1'),/EMA 4 on close/);
});
test('queued combination rejects hidden layers and changes after sample',async()=>{
 const p=await mismatch();await p.ok('plot EMA 3 ± 0.8 ATR 3');await p.ok(approve);
 const steps=p.plan('use envelope 2 and pair 1 for the plan');await p.ok('isolate drawing 1');
 assert.equal((await tasks.run(steps,p.env)).ok,false);await p.ok('show all my drawings');append(p,90);
 assert.equal((await p.ask(repair)).ok,false);
});
test('cancel plan while revision pending never resumes or selects silently',async()=>{
 const p=await mismatch();await p.ok(repair);await p.ok('cancel zone plan');assert.doesNotMatch(await p.ok(approve),/Zone plan/);
 assert.equal((await p.ask(resume)).ok,false);
});
