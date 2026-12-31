import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const mark='mark that one',approve='approve drawing',scan='show a trade opportunity';
async function page(bar={}){
 const p=historyPage();Object.assign(p.bars.at(-2),bar);
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);await p.ok(scan);return p;
}
const demand='switch the reviewed zones to demand only',supply='keep only supply on the reviewed drawing',
 pair='switch the approved zone drawing to both zones',other='switch the approved drawing to the other side';
async function drawn(q='mark both reviewed zones',bar={}){
 const p=await page(bar);await p.ok(q);await p.ok(approve);p.setNow(50000);
 p.swap=async q=>{await p.ok(q);await p.ok(approve);assert.equal(p.layers.length,1)};
 p.edges=()=>{p.ops.length=0;p.paint();return p.ops.filter(o=>o[0]==='moveTo')};
 return p;
}
test('fresh edit clock after expired conversation retains original demand pivot',async()=>{
 const p=await drawn();const old=p.layers[0];assert.match(await p.ok(demand),/Replace both with demand.*5 to 8.*below 5.*15:13:20 UTC.*30 seconds/);
 assert.deepEqual(p.layers,[old]);await p.ok(approve);assert.deepEqual(p.edges(),[['moveTo',185,95]]);
});
test('keep only supply retains its upper break and opposite retest attribution',async()=>{
 const p=await drawn();assert.match(await p.ok(supply),/Supply 12 to 15.*above 15.*Only demand met/);await p.ok(approve);
 assert.deepEqual(p.edges(),[['moveTo',182,85]]);
});
test('switch to opposite side reuses original review after conversation ended',async()=>{
 const p=await drawn(mark);await p.swap(other);assert.deepEqual(p.edges(),[['moveTo',182,85]]);
 await p.swap(other);assert.deepEqual(p.edges(),[['moveTo',185,95]]);
});
test('expand a switched single back to the immutable original pair',async()=>{
 const p=await drawn();const original=p.edges();await p.swap(supply);await p.swap(pair);assert.deepEqual(p.edges(),original);
});
test('inspect distinguishes pending changes from installed drawing',async()=>{
 const p=await drawn();await p.ok(demand);assert.match(await p.ok('inspect the approved zone drawing'),/Approved .*Both reviewed zones.*Pending switch to demand/);
 await p.ok(approve);assert.match(await p.ok('review reviewed zone drawing'),/Approved .*Demand 5 to 8/);
});
test('multiple corrections disarm approval and keep initial edit clock',async()=>{
 const p=await drawn();await p.ok(demand);const queued=p.plan(approve);p.setNow(79000);
 assert.match(await p.ok('other side'),/Replace both with supply.*within 1 second /);
 assert.equal((await tasks.run(queued,p.env)).ok,false);await p.ok(approve);assert.deepEqual(p.edges(),[['moveTo',182,85]]);
});
test('reverting to current selection removes draft without replacing original',async()=>{
 const p=await drawn(),old=p.layers[0];await p.ok(supply);assert.match(await p.ok('both'),/No switch pending/);
 assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,[old]);
});
test('cancellation preserves layer and invalidates queued approval after restaging',async()=>{
 const p=await drawn(),old=p.layers[0];await p.ok(demand);const queued=p.plan(approve);await p.ok('cancel zone switch');await p.ok(demand);
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.deepEqual(p.layers,[old]);
});
test('successive undo restores actual previous layers through pair and singles',async()=>{
 const p=await drawn(),old=p.layers[0];await p.swap(demand);const middle=p.layers[0];await p.swap(other);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[middle]);assert.match(await p.ok('undo Saturn drawing'),/Restored both/);
 assert.deepEqual(p.layers,[old]);
});
test('other side requires clarification on a pair',async()=>{
 const p=await drawn();assert.match((await p.ask(other)).text,/Specify supply or demand/);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.edges().length,2);
});
test('invalidated other side cannot be revived by switching or expanding',async()=>{
 const p=await drawn('mark reviewed supply',{low:3,close:4});
 for(const q of [other,pair])assert.match((await p.ask(q)).text,/Invalidated by a close at 4.*unchanged/);
 assert.deepEqual(p.edges(),[['moveTo',182,85]]);
});
test('two independent singles refuse ambiguous replacement',async()=>{
 const p=await page();for(const q of ['mark reviewed demand','mark reviewed supply']){await p.ok(q);await p.ok(approve);}
 assert.match((await p.ask(pair)).text,/multiple reviewed drawings/);assert.equal(p.layers.length,2);
});
test('different panel, layout, market, replay, or revised history refuse edit',async()=>{
 for(const change of [p=>p.state.activeChart=2,p=>p.state.layout=2,p=>p.state.market='eur',p=>p.cx.replay=()=>true,p=>p.bars.at(-51).low--,p=>p.bars.at(-1).time++,p=>p.cx.visible=()=>false]){
 const p=await drawn(),old=p.layers[0];change(p);assert.equal((await p.ask(demand)).ok,false);assert.deepEqual(p.layers,[old]);}
});
test('queued switch cannot apply after replacement or original time window',async()=>{
 const p=await drawn();const queued=p.plan(demand);await p.swap(supply);assert.equal((await tasks.run(queued,p.env)).ok,false);
 const expired=p.plan(pair);p.setNow(80000);assert.equal((await tasks.run(expired,p.env)).ok,false);
});
test('approval validates clock, panel and warmup against original receipt',async()=>{
 for(const change of [p=>p.setNow(80000),p=>p.state.activeChart=2,p=>p.bars.at(-40).high++,p=>p.bars.at(-1).time++]){
 const p=await drawn(),old=p.layers[0];await p.ok(demand);change(p);assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,[old]);}
});
test('synchronous panel switch during replacement leaves approved pair attached',async()=>{
 const p=await drawn(),old=p.layers[0];await p.ok(supply);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.state.activeChart=2};
 assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,[old]);
});
test('failed pair detachment rolls back replacement',async()=>{
 const p=await drawn(),old=p.layers[0],remove=p.cx.series.detachPrimitive;p.cx.series.detachPrimitive=l=>{if(l===old)throw Error();remove(l)};
 await p.ok(demand);assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,[old]);
});
test('a switch request does not consume a pending original reviewed-zone approval',async()=>{
 const p=await page();await p.ok(mark);assert.equal((await p.ask(pair)).ok,false);await p.ok(approve);
 assert.equal(p.layers.length,1);p.paint();assert.deepEqual(p.ops.filter(o=>o[0]==='moveTo'),[['moveTo',185,95]]);
});
test('forming ticks preserve switch evidence and exact evaluated cutoff',async()=>{
 const p=await drawn();await p.ok(demand);p.bars.at(-1).high=999;await p.ok(approve);
 assert.deepEqual(p.edges(),[['moveTo',185,95]]);assert.deepEqual(p.ops.find(o=>o[0]==='lineTo'),['lineTo',199,95]);
});
