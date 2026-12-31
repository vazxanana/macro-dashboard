import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='box the last 20 completed candles and draw a Fibonacci retracement between their low and high',approve='approve drawing';
function page(){
 const p=historyPage();p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 p.opsFor=k=>p.ops.filter(o=>o[0]===k);return p;
}
async function view(){const p=page();p.preview=await p.ok(cmd);return p;}
const overview='what happened after the box';
const prices=[[10,16,9,11],[11,15,5,10],[10,17,8,16],[16,19,16,18],[17,18,12,15],[10,11,4,10],[10,11,2,3],[4,12,3,9],[10,17,4,10],[10,17,9,16]];
async function review(rows=prices){
 const p=await view();await p.ok(approve);
 for(const [open,high,low,close] of rows){
 const b=p.bars.at(-1);Object.assign(b,{open,high,low,close});
 p.bars.push({time:b.time+3600,open:10,close:999,high:999,low:1});
 }
 return p;
}
async function ready(rows){const p=await review(rows);await p.ok(overview);return p;}
const failure='mark first failed break',sweep='mark first upper wick sweep';
test('first failed break reads back both exact UTC closes without drawing',async()=>{
 const p=await ready();assert.match(await p.ok(failure),/Break 16 at 2023-11-23 08:13:20 UTC and Return 15 at 2023-11-23 10:13:20 UTC/);assert.equal(p.layers.length,1);
});
test('approved pair paints at both close coordinates and one undo leaves the box',async()=>{
 const p=await ready(),box=p.layers[0];await p.ok(failure);await p.ok(approve);p.paint();
 assert.deepEqual(p.opsFor('fillRect'),[['fillRect',199,81,6,6],['fillRect',201,82,6,6]]);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[box]);
});
test('mark that follows a specific inspected upper sweep at wick high',async()=>{
 const p=await ready();await p.ok('first upper wick sweep');assert.match(await p.ok('mark that'),/Sweep 16/);
 await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('fillRect'),[['fillRect',197,81,6,6]]);
});
test('return answer pins exact lower reentry only',async()=>{
 const p=await ready();await p.ok('latest return');assert.match(await p.ok('mark that one'),/Return 9 at .*13:13:20 UTC/);
 await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('fillRect'),[['fillRect',204,88,6,6]]);
});
test('revise to break only invalidates queued approval',async()=>{
 const p=await ready();await p.ok(failure);const old=p.plan(approve);await p.ok('just the break candle');
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);p.paint();assert.equal(p.opsFor('fillText').length,1);assert.equal(p.opsFor('fillText')[0][1],'Break 16');
});
test('return only and both candles revise the same pending preview',async()=>{
 const p=await ready();await p.ok(failure);assert.doesNotMatch(await p.ok('return only'),/Break 16/);
 assert.match(await p.ok('both candles'),/Break 16.*Return 15/);assert.equal(p.layers.length,1);
});
test('navigate next and previous within side filter without falling through at ends',async()=>{
 const p=await ready();await p.ok(sweep);assert.match(await p.ok('next one'),/Sweep 17 at .*14:13:20/);
 assert.equal((await p.ask('next one')).ok,false);assert.match(await p.ok('previous one'),/Sweep 16/);
});
test('UTC return timestamp selects complete originating episode',async()=>{
 const p=await ready();assert.match(await p.ok('mark failed break at 2023-11-23 13:13:20 UTC'),/Break 3 at .*12:13:20 UTC and Return 9/);
 assert.equal((await p.ask('mark failed break at 2023-11-23 13:15 UTC')).ok,false);
});
test('dual sweep requests side and lower choice paints exact low',async()=>{
 const p=await ready();assert.match((await p.ask('mark latest sweep')).text,/Specify upper or lower/);
 await p.ok('mark lower sweep at 2023-11-23 14:13 UTC');await p.ok(approve);p.paint();
 assert.deepEqual(p.opsFor('fillRect'),[['fillRect',205,93,6,6]]);
});
test('filtered selection preserves one bar horizon',async()=>{
 const p=await ready();await p.ok('failed breaks within 1 bar');assert.match(await p.ok('mark it'),/Break 3/);
 assert.equal((await p.ask('previous one')).ok,false);
});
test('unresolved break cannot be marked as failed',async()=>{
 const p=await ready([[10,17,9,16]]);assert.equal((await p.ask(failure)).ok,false);assert.equal((await p.ask(approve)).ok,false);
});
test('duplicate annotation prevented after fresh review',async()=>{
 const p=await ready();await p.ok(failure);await p.ok(approve);await p.ok(overview);assert.match((await p.ask(failure)).text,/already marked/);assert.equal(p.layers.length,2);
});
test('queued mark rejects changed evidence',async()=>{
 const p=await ready(),step=p.plan(sweep);p.bars[200].high++;assert.equal((await tasks.run(step,p.env)).ok,false);
});
test('approval rejects revised source, later history, panel switch, expiry or new bar',async()=>{
 for(const change of [p=>p.bars[198].high++,p=>p.bars[204].high++,p=>p.state.activeChart++,p=>p.setNow(31001),p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})]){
 const p=await ready();await p.ok(failure);change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,1);}
});
test('attachment race rolls back only the new annotation',async()=>{
 const p=await ready();await p.ok(sweep);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[200].high++};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,1);
});
test('approved marks survive append but stop painting after evidence correction',async()=>{
 const p=await ready();await p.ok(failure);await p.ok(approve);p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});p.paint();assert.equal(p.opsFor('fillRect').length,2);
 p.ops.length=0;p.bars[202].high++;p.paint();assert.equal(p.ops.length,0);
});
test('direct annotation without a report refuses revision on changed evidence',async()=>{
 const p=await review();await p.ok(failure);p.bars[204].high++;assert.equal((await p.ask('return only')).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
});
test('unapproved box review cannot be replaced by event annotation',async()=>{
 const p=await view();await p.ok('shift box 2 bars earlier');await p.ok(overview);
 assert.match((await p.ask(failure)).text,/Approve the combined drawing/);
 await p.ok(approve);assert.equal(p.layers.length,1);
});
