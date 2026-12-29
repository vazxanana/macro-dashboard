import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const box='draw a box from 2023-11-22 12:13:20 to 17:13:20 UTC',approve='approve drawing';
const line='draw a trend line from the upper wick at 2023-11-22 12:13:20 UTC to the lower wick at 15:13:20 UTC';
function page(){
 const p=historyPage();p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 p.opsFor=k=>p.ops.filter(o=>o[0]===k);return p;
}
const fib='draw a Fibonacci retracement on this wick line',custom=fib+' with 75%, 25% and 50%';
async function view(q=fib){const p=page();await p.ok(line);p.preview=await p.ok(q);return p;}
test('default direction and levels use completed UTC wick endpoints',async()=>{
 const p=await view();assert.match(p.preview,/Falling swing .*0% at 2023-11-22 15:13:20 UTC, 100% at 2023-11-22 12:13:20 UTC.*0% = 5, 23.6% = 7.36, 38.2% = 8.82, 50% = 10, 61.8% = 11.18, 78.6% = 12.86, 100% = 15/);
 assert.equal(p.layers.length,0);
});
test('custom percentages sort numerically and preserve outer anchors',async()=>{
 const p=await view(custom);assert.match(p.preview,/0% = 5, 25% = 7.5, 50% = 10, 75% = 12.5, 100% = 15/);
 assert.doesNotMatch(p.preview,/61.8%/);
});
test('direction flips prices without moving the underlying line',async()=>{
 const p=await view();assert.match(await p.ok('reverse fib'),/Rising swing.*61.8% = 8.82/);
 assert.match(await p.ok('what is the slope'),/Falling from 15 to 5/);
});
test('explicit swing direction is idempotent',async()=>{
 const p=await view(custom);await p.ok('low to high');assert.match(await p.ok('low to high'),/25% = 12.5/);
 assert.match(await p.ok('high to low'),/25% = 7.5/);
});
test('insert and remove specific custom percentages',async()=>{
 const p=await view(custom);assert.match(await p.ok('add fib levels 38.2 and 61.8'),/25% = 7.5, 38.2% = 8.82, 50% = 10, 61.8% = 11.18/);
 assert.doesNotMatch(await p.ok('remove level 50%'),/50% =/);
});
test('replace set and restore defaults without resetting direction',async()=>{
 const p=await view();await p.ok('reverse fib');assert.match(await p.ok('set fib levels to 20%, 80%'),/0% = 15, 20% = 13, 80% = 7, 100% = 5/);
 assert.match(await p.ok('restore default fib levels'),/Rising swing.*23.6% = 12.64/);
});
test('reject duplicate, out of range, excess precision and unsupported level counts without changing preview',async()=>{
 const p=await view(custom),old=p.plan(approve);
 for(const bad of ['add level 25','remove level 0','remove level 88','set levels to 50, 50','use levels 100.1','use levels -2','use levels 0, 100','use levels 12.34','use levels 1,2,3,4,5,6,7,8,9'])assert.equal((await p.ask(bad)).ok,false,bad);
 assert.ok((await tasks.run(old,p.env)).ok);assert.equal(p.layers.length,1);
});
test('anchor edits recompute all custom prices and preserve exact UTC readback',async()=>{
 const p=await view(custom);assert.match(await p.ok('move end to low at 17:13:20'),/low 9 at .*17:13:20.*25% = 10.5, 50% = 12, 75% = 13.5/);
});
test('undo conversion restores original line and redo restores custom levels',async()=>{
 const p=await view(custom);assert.doesNotMatch(await p.ok('undo fib edit'),/Fibonacci/);
 assert.match(await p.ok('redo fib edit'),/Fibonacci.*25% = 7.5/);
 assert.doesNotMatch(await p.ok('back to the line'),/Fibonacci/);
});
test('level inspection returns a signed historical close relation and preserves approval',async()=>{
 const p=await view();const old=p.plan(approve);
 assert.match(await p.ok('inspect wick fib level 61.8%'),/11.18.*close 9 is 2.18 price units below/);
 assert.equal((await p.ask('inspect wick fib 33%')).ok,false);
 assert.ok((await tasks.run(old,p.env)).ok);
 assert.match(await p.ok('show wick fib levels'),/Approved.*61.8% = 11.18/);
});
test('one approved primitive contains wick guide, exact bounded levels, labels and two handles',async()=>{
 const p=await view(custom);p.cx.series.priceToCoordinate=v=>500-v*20;
 await p.ok(approve);assert.equal(p.layers.length,1);p.paint();
 assert.deepEqual(p.opsFor('lineTo'),[['lineTo',185,400],['lineTo',185,400],['lineTo',185,200],['lineTo',185,350],['lineTo',185,300],['lineTo',185,250]]);
 assert.equal(p.opsFor('fillRect').length,2);assert.equal(p.opsFor('fillText').length,5);
 assert.ok(p.opsFor('fillText').some(o=>o[1]==='75% · 12.5'));
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('old approval rejected after conversion, direction revision and cancellation',async()=>{
 const p=page();await p.ok(line);const old=p.plan(approve);await p.ok(fib);assert.equal((await tasks.run(old,p.env)).ok,false);
 const first=p.plan(approve);await p.ok('flip the fib');assert.equal((await tasks.run(first,p.env)).ok,false);
 await p.ok('cancel fib preview');assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('flat line and box refuse conversion but keep the source intact',async()=>{
 for(const shape of [box,'connect highs from 2023-11-22 13:13:20 to 14:13:20']){
 const p=page();await p.ok(shape);assert.equal((await p.ask(fib)).ok,false);await p.ok(approve);assert.equal(p.layers.length,1);}
});
test('preview inherits original deadline and completed timeline',async()=>{
 for(const change of [p=>p.setNow(31000),p=>p.state.activeChart=2,p=>p.bars[183].high++,p=>p.bars.at(-1).time++]) {
 const p=page();await p.ok(line);p.setNow(30000);assert.match(await p.ok(custom),/within 1 second /);change(p);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('approved retracement ignores ticks but hides after anchor corrections',async()=>{
 const p=await view();await p.ok(approve);p.bars.at(-1).high=999;p.paint();assert.equal(p.opsFor('lineTo').length,8);
 p.bars[182].high++;p.ops.length=0;p.paint();assert.equal(p.opsFor('lineTo').length,0);assert.equal((await p.ask('show wick fib levels')).ok,false);
});
test('synchronous change at attachment removes all fib components',async()=>{
 const p=await view();p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[185].low--};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
