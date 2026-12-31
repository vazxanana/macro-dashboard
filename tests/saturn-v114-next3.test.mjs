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
async function marked(q=failure){
 const p=await ready();await p.ok(q);await p.ok(approve);return p;
}
test('explains original break and first close back on edge',async()=>{
 const p=await marked();assert.match(await p.ok('why did it fail'),/08:13:20 UTC.*Closed 1 beyond 15.*10:13:20 UTC.*close 15.*First close back/);assert.equal(p.layers.length,2);
});
test('wick only proof uses both body endpoints',async()=>{
 const p=await marked(sweep);assert.match(await p.ok('why was that a sweep'),/open 10, high 16, low 9, close 11.*Both body endpoints.*wick passed 15 by 1/);
 assert.equal((await p.ask('return candle')).ok,false);
});
test('independent wick lengths for return bar',async()=>{
 const p=await marked();assert.match(await p.ok('show return wick'),/10:13:20 UTC.*Upper wick 1, lower wick 3/);
});
test('break and return body sizes and directions',async()=>{
 const p=await marked();assert.match(await p.ok('break body'),/Body 10 to 16, size 6 .* up/);assert.match(await p.ok('return body'),/size 2 .* down/);
});
test('source box reports original UTC endpoints and selected boundary',async()=>{
 const p=await marked();assert.match(await p.ok('show source box'),/Box 5 to 15 .*UTC to .*UTC.*upper boundary 15/);
});
test('counts outside closes and timestamp difference',async()=>{
 const p=await marked();assert.match(await p.ok('duration'),/2 consecutive outside closes.*7200 seconds/);
});
test('largest overshoot can occur between marked candles',async()=>{
 const p=await marked();assert.match(await p.ok('overshoot'),/19 at .*09:13:20 UTC .*4 past 15/);
});
test('edge vs interior return depth measured from correct side',async()=>{
 const a=await marked(),b=await marked('mark latest failed break');
 assert.match(await a.ok('reentry depth'),/0 inside from 15 .*on the boundary/);assert.match(await b.ok('reentry depth'),/4 inside from 5/);
});
test('dual sweep can switch sides without implying order',async()=>{
 const p=await marked('mark latest upper sweep');assert.match(await p.ok('both edges'),/Intrabar order unknown/);
 await p.ok('switch to lower wick');await p.ok(approve);p.paint();assert.equal(p.opsFor('fillText')[0][1],'Sweep 4');assert.equal(p.layers.length,2);
});
test('absent opposite sweep and fictitious closing break refused',async()=>{
 const p=await marked(sweep);for(const q of ['switch to lower wick','return only','outside closes'])assert.equal((await p.ask(q)).ok,false);assert.equal(p.layers.length,2);
});
test('preview keeps approved evidence and approval survives questions',async()=>{
 const p=await marked(),layer=p.layers.at(-1);await p.ok('keep only the return');const queued=p.plan(approve);
 assert.match(await p.ok('break ohlc'),/open 10, high 17, low 8, close 16/);assert.equal(p.layers.at(-1),layer);
 assert.ok((await tasks.run(queued,p.env)).ok);p.paint();assert.deepEqual(p.opsFor('fillText').map(o=>o[1]),['Return 15']);
});
test('corrections preserve original layers through successive undo',async()=>{
 const p=await marked(),both=p.layers.at(-1);await p.ok('return only');await p.ok(approve);const one=p.layers.at(-1);
 await p.ok('break only');await p.ok(approve);await p.ok('undo Saturn drawing');assert.equal(p.layers.at(-1),one);
 assert.match(await p.ok('body'),/size 2/);await p.ok('undo Saturn drawing');assert.equal(p.layers.at(-1),both);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,1);
});
test('revision invalidates prior approval and cancellation keeps original',async()=>{
 const p=await marked(),old=p.layers.at(-1);await p.ok('return only');const step=p.plan(approve);await p.ok('break only');
 assert.equal((await tasks.run(step,p.env)).ok,false);await p.ok('cancel annotation edit');assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.at(-1),old);
});
test('select older annotation without moving a newer drawing',async()=>{
 const p=await marked();await p.ok(overview);await p.ok(sweep);await p.ok(approve);const latest=p.layers.at(-1);
 assert.match(await p.ok('inspect range annotation 1'),/failed break/);await p.ok('return only');await p.ok(approve);assert.equal(p.layers.length,3);assert.ok(p.layers.includes(latest));
 await p.ok('undo Saturn drawing');assert.match(await p.ok('inspect latest range marker'),/wick sweep/);
});
test('expired context requires explicit inspection',async()=>{
 const p=await marked();p.setNow(31001);assert.equal((await p.ask('return body')).ok,false);await p.ok('inspect range annotation');await p.ok('return body');
});
test('queued evidence cannot migrate to different chart or corrected bars',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>p.bars[198].low--,p=>p.bars[203].high++,p=>p.ok('undo Saturn drawing')]){
 const p=await marked();const step=p.plan('break wick');await change(p);assert.equal((await tasks.run(step,p.env)).ok,false);}
});
test('attachment failure retains original pair',async()=>{
 const p=await marked(),old=p.layers.at(-1);await p.ok('return only');p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[203].high++};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);assert.equal(p.layers.at(-1),old);
});
test('later candles cannot rewrite measured overshoot or create a sweep',async()=>{
 const p=await marked();p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
 assert.match(await p.ok('overshoot'),/19 at .*09:13:20/);assert.equal((await p.ask('why was that a sweep')).ok,false);
});
