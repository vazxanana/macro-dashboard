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
test('preview binds original pivot, evaluation time and invalidation to discussion',async()=>{
 const p=await page();await p.ok('explain demand');
 assert.match(await p.ok(mark),/panel 1.*Demand 5 to 8.*close below 5.*pivot 2023-11-22 15:13:20 UTC through 2023-11-23 05:13:20 UTC, close 10.*wick alone/);
 assert.equal(p.layers.length,0);
});
test('demand lower edge and exact reviewed width share one undoable layer',async()=>{
 const p=await page();await p.ok('mark demand with its invalidation edge');await p.ok(approve);p.paint();
 assert.equal(p.layers.length,1);assert.deepEqual(p.ops.filter(o=>['rect','moveTo','lineTo'].includes(o[0])),[['rect',185,92,14,3],['moveTo',185,95],['lineTo',199,95]]);
 assert.match(p.ops.find(o=>o[0]==='fillText')[1],/Demand invalidation.*below 5/);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('explicitly discussed supply is drawable without claiming a supply retest',async()=>{
 const p=await page();await p.ok('explain supply');assert.match(await p.ok(mark),/Supply 12 to 15.*Zone only.*No confirmed retest/);
 await p.ok(approve);p.paint();assert.deepEqual(p.ops.find(o=>o[0]==='moveTo'),['moveTo',182,85]);
 assert.deepEqual(p.ops.find(o=>o[0]==='lineTo'),['lineTo',199,85]);
 assert.match(p.ops.find(o=>o[0]==='fillText')[1],/above 15/);
});
test('distance tie asks for selection even after an earlier retest',async()=>{
 const p=await page();await p.ok('which is nearer');assert.match(await p.ok(mark),/Which reviewed zone/);
 assert.equal(p.layers.length,0);assert.match(await p.ok('supply'),/Supply 12 to 15/);await p.ok(approve);
});
test('nearest preview resolves on closed distances without a retest',async()=>{
 const p=await page({low:9,open:10,close:11});assert.match(await p.ok('mark the closer zone'),/Supply 12 to 15.*Zone only/);
});
test('other side revises the pending zone and disarms a queued approval',async()=>{
 const p=await page();await p.ok(mark);const old=p.plan(approve);assert.match(await p.ok('other side'),/Supply 12 to 15/);
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);assert.equal(p.layers.length,1);
});
test('switching through an explanation invalidates earlier approval',async()=>{
 const p=await page();await p.ok(mark);const old=p.plan(approve);await p.ok('explain the other side');
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.match(await p.ok(mark),/Supply 12 to 15/);
});
test('cancel and reselect reject old approval for identical geometry',async()=>{
 const p=await page();await p.ok(mark);const old=p.plan(approve);await p.ok('cancel zone preview');await p.ok(mark);
 assert.equal((await tasks.run(old,p.env)).ok,false);assert.equal(p.layers.length,0);await p.ok(approve);
});
test('unbound approval cannot authorize a reviewed edge',async()=>{
 const p=await page();const generic=tasks.plan(approve);await p.ok(mark);
 assert.equal((await tasks.run(generic,p.env)).ok,false);assert.equal(p.layers.length,0);
});
test('invalidated zone rejected and failed correction retires prior preview',async()=>{
 const p=await page({low:3,close:4});await p.ok('mark reviewed supply');
 const r=await p.ask('use demand');assert.equal(r.ok,false);assert.match(r.text,/Invalidated by a close at 4/);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('preview revisions retain original review expiry',async()=>{
 const p=await page();await p.ok(mark);p.setNow(30000);assert.match(await p.ok('other side'),/within 1 seconds?/);
 p.setNow(31000);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('forming ticks never move the reviewed edge or extend the box',async()=>{
 const p=await page();await p.ok(mark);p.bars.at(-1).high=999;await p.ok(approve);p.paint();
 assert.deepEqual(p.ops.find(o=>o[0]==='lineTo'),['lineTo',199,95]);
});
test('panel, visibility, time rollover or any reviewed OHLC revision block attachment',async()=>{
 for(const change of [p=>p.state.activeChart=2,p=>p.cx.visible=()=>false,p=>p.bars.at(-1).time++,p=>p.bars.at(-51).high++,p=>p.bars.at(-2).close++]){
 const p=await page();await p.ok(mark);change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('recheck during attachment rolls back the full edge layer',async()=>{
 const p=await page();await p.ok(mark);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-2).high++};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('duplicate preview refused after approval and revised history suppresses rendering',async()=>{
 const p=await page();await p.ok(mark);await p.ok(approve);
 assert.equal((await p.ask(mark)).ok,false);p.bars.at(-10).low--;p.paint();
 assert.equal(p.ops.some(o=>o[0]==='rect'),false);assert.equal(p.layers.length,1);
});
test('queued choice cannot overwrite a newer selection',async()=>{
 const p=await page();const old=p.plan(mark);await p.ok('mark reviewed supply');
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);p.paint();
 assert.match(p.ops.find(o=>o[0]==='fillText')[1],/Supply/);
});
test('other side before any draft explains the zone and waits for an explicit mark',async()=>{
 const p=await page();assert.match(await p.ok('other side'),/Supply 12 to 15 formed/);
 assert.equal(p.layers.length,0);assert.match(await p.ok(mark),/Supply 12 to 15.*Zone only/);
});
