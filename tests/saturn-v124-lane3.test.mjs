import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='mark highs and lows, supply and demand and Fibonacci for the last 20 completed candles',approve='approve drawing';
function page(){
 const p=historyPage();p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 p.opsFor=k=>p.ops.filter(o=>o[0]===k);return p;
}
async function view(){const p=page();p.preview=await p.ok(cmd);return p;}
const overlap='show range overlap',long=cmd.replace('20','40');
test('one preview ties extreme wicks to zone boundaries and Fib prices',async()=>{
 const p=await view();assert.match(p.preview,/20 completed bars.*high 15 at .*12:13:20 UTC.*low 5 at .*15:13:20 UTC.*61.8% = 11.18.*supply #1.*12 to 15.*demand #1.*5 to 8/);
 assert.equal(p.layers.length,0);
});
test('window-first phrasing and explicit direction map prices correctly',async()=>{
 const p=page();assert.match(await p.ok('for the last twenty closed bars, plot high/low, supply/demand and fib from low to high'),/Retracement reversed.*0% = 15.*supply #1.*demand #1/);
});
test('historical offsets isolate all components from later highs and invalidation',async()=>{
 const p=page();Object.assign(p.bars[198],{high:90,close:80});
 const s=await p.ok('mark high and low, supply and demand and fib from 40 bars ago to 21 bars ago');
 assert.match(s,/20 completed bars.*high 15.*supply #1.*No later close above 15 within the window/);
 await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('rect').map(r=>r[1]+r[3]),[179,179,179]);
});
test('explicit UTC window uses exact opens and evidence by side',async()=>{
 const p=page();await p.ok('preview highs lows supply demand fib from 2023-11-22 10:13:20 to 2023-11-23 05:13:20 UTC');
 const s=await p.ok('explain range supply');assert.match(s,/two candles on each side.*\nsupply #1.*Close 9 below 10.*14:13:20 UTC/);
 assert.doesNotMatch(s,/demand #1/);assert.match(await p.ok('review range demand'),/Close 11 above 10.*17:13:20/);
});
test('boundaries are inclusive in overlap and reverse on direction edit',async()=>{
 const p=await view();assert.match(await p.ok(overlap),/supply • 78.6% at 12.86, 100% at 15\ndemand • 0% at 5, 23.6% at 7.36/);
 await p.ok('flip fib');assert.match(await p.ok(overlap),/supply • 0% at 15.*\ndemand .*100% at 5/);
});
test('custom levels recalculate zone membership',async()=>{
 const p=await view();await p.ok('set fib levels to 10%, 50%, 90%');const s=await p.ok(overlap);
 assert.match(s,/supply • 90% at 14.*\ndemand .*10% at 6/);assert.doesNotMatch(s,/23.6/);
});
test('one rendered primitive with two colored zone bounds and labels, one undo',async()=>{
 const p=await view();await p.ok(approve);assert.equal(p.layers.length,1);p.paint();
 assert.deepEqual(p.opsFor('rect'),[['rect',180,85,19,10],['rect',182,85,17,3],['rect',185,92,14,3]]);
 assert.ok(p.opsFor('fillText').some(r=>r[1]==='supply 12–15'));assert.ok(p.opsFor('fillText').some(r=>r[1]==='demand 5–8'));
 assert.match(await p.ok('explain approved range zones'),/Approved.*\nsupply.*\ndemand/);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('add both sides to existing custom range and retain its levels',async()=>{
 const p=page();await p.ok('box last 20 bars with fib');await p.ok('set fib levels to 20%, 80%');
 assert.match(await p.ok('add supply and demand zones'),/20% = 7, 80% = 13.*supply #1.*demand #1/);
});
test('single-side revision disarms queued approval and permits restoring',async()=>{
 const p=await view(),queued=p.plan(approve);assert.doesNotMatch(await p.ok('keep only demand'),/supply #/);
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal((await p.ask('show range supply')).ok,false);
 await p.ok('restore supply');await p.ok(approve);p.paint();assert.equal(p.opsFor('rect').length,3);
});
test('older pivot selection affects only requested side',async()=>{
 const p=page();await p.ok(long);await p.ok('use older supply');await p.ok(approve);p.paint();
 assert.deepEqual(p.opsFor('rect').map(r=>r[1]),[160,162,185]);
});
test('rank unavailable retains last valid preview',async()=>{
 const p=await view();assert.equal((await p.ask('choose #2 demand')).ok,false);
 assert.match(await p.ok('review range plan'),/demand #1/);await p.ok(approve);
});
test('undo and redo restore precise side choice',async()=>{
 const p=await view();await p.ok('drop demand');assert.match(await p.ok('undo plan edit'),/demand #1/);
 assert.doesNotMatch(await p.ok('redo plan edit'),/demand #1/);await p.ok(approve);p.paint();assert.equal(p.opsFor('rect').length,2);
});
test('unconfirmed supply requires explicit narrower choice',async()=>{
 const p=page();p.bars[184].close=10;assert.match((await p.ask(cmd)).text,/supply #1 unavailable.*keep only demand/);
 assert.equal((await p.ask(approve)).ok,false);await p.ok('keep only demand');await p.ok(approve);p.paint();assert.equal(p.opsFor('rect').length,2);
});
test('short window cannot authorize partial plan, resizing resolves it',async()=>{
 const p=page();assert.match((await p.ask(cmd.replace('20','9'))).text,/at least 10/);
 assert.equal((await p.ask(approve)).ok,false);assert.match(await p.ok('use the last 20 candles'),/supply #1.*demand #1/);
});
test('changing window recomputes counts and timestamps',async()=>{
 const p=await view();assert.match(await p.ok('use the last 40 bars'),/40 completed bars.*supply #1 of 2.*demand #1 of 2/);
 await p.ok('shift window by 20 bars earlier');await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('rect').map(r=>r[1]),[140,162,165]);
});
test('accepted latest pivot can use the final two completed confirmations',async()=>{
 const p=page();Object.assign(p.bars[197],{high:14,low:10,open:11,close:10});p.bars[199].close=9;
 assert.match(await p.ok(cmd),/supply #1 of 2.*11 to 14.*Close 9 below 10/);
});
test('cancel, stale completed candle or different panel cannot attach',async()=>{
 for(const change of [async p=>p.ok('cancel range plan'),p=>p.bars[184].close++,p=>p.state.activeChart++,p=>p.setNow(31000)]){
 const p=await view();await change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('approved inspection rejects changed pivot evidence',async()=>{
 const p=await view();await p.ok(approve);p.bars[182].high=16;assert.equal((await p.ask('show approved range overlap')).ok,false);
});
test('removing both zones retains inspectable extrema and restores with one edit undo',async()=>{
 const p=await view();await p.ok('remove both zones');
 assert.match(await p.ok('review range plan'),/high 15.*low 5.*61.8% = 11.18.*No supply or demand zones included/);
 assert.equal((await p.ask(overlap)).ok,false);
 assert.match(await p.ok('undo plan edit'),/supply #1.*demand #1/);
});
