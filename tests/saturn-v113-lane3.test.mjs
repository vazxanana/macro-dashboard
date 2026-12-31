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
test('single plan uses closed count and chronology rather than noun order',async()=>{
 const p=await view();assert.match(p.preview,/20 completed bars inclusive.*chronological high to low.*high 15 at .*12:13:20 UTC.*low 5 at .*15:13:20 UTC.*61.8% = 11.18/);
 assert.equal(p.layers.length,0);
});
test('spoken count and reversed chronological extrema',async()=>{
 const p=page();p.bars[195].high=19;assert.match(await p.ok('box the last twenty closed bars with a fib'),/chronological low to high.*low 5.*high 19.*0% = 19/);
});
test('explicit from direction overrides chronology and can be restored',async()=>{
 const p=page();assert.match(await p.ok(cmd.replace('between their low and high','from low to high')),/reversed relative to time.*0% = 15/);
 assert.match(await p.ok('restore chronological order'),/follows time.*0% = 5/);
});
test('box covers entire interval, guide covers extrema, levels share full width, one undo',async()=>{
 const p=await view();await p.ok(approve);assert.equal(p.layers.length,1);p.paint();
 assert.deepEqual(p.opsFor('rect'),[['rect',180,85,19,10]]);assert.deepEqual(p.opsFor('moveTo')[0],['moveTo',182,85]);
 assert.deepEqual(p.opsFor('lineTo')[0],['lineTo',185,95]);assert.equal(p.opsFor('lineTo').filter(o=>o[1]===199).length,7);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('same candle cannot invent an order and tied alternative resolves it',async()=>{
 const p=page();p.bars[182].low=5;assert.match((await p.ask(cmd)).text,/Intrabar order is unknown.*last low/);
 assert.equal((await p.ask(approve)).ok,false);assert.match(await p.ok('use the last low'),/last of 2 equal lows/);await p.ok(approve);
});
test('same candle unique extremes can be resolved by changing the window',async()=>{
 const p=page();p.bars[182].low=4;assert.equal((await p.ask(cmd)).ok,false);
 assert.match(await p.ok('use the last 16 candles'),/16 completed bars/);
});
test('latest tied high changes direction and disarms queued approval',async()=>{
 const p=page();p.bars[194].high=15;assert.match(await p.ok(cmd),/first of 2 equal highs/);
 const old=p.plan(approve);assert.match(await p.ok('choose the latest high'),/chronological low to high.*last of 2 equal highs/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
});
test('direction question preserves approval and combined guide slope',async()=>{
 const p=await view(),old=p.plan(approve);assert.match(await p.ok('why that direction'),/chronological high to low/);
 assert.match(await p.ok('what is the slope'),/over 3 intervals/);assert.ok((await tasks.run(old,p.env)).ok);
});
test('box edge evidence uses full 20 bars while fib uses only four anchor bars',async()=>{
 const p=await view();assert.match(await p.ok('show box edge touches'),/candle 3.*candle 6/);
 assert.match(await p.ok('show wick fib 50% history'),/4 completed candles inside/);
});
test('resizing preserves custom percentages and rescans actual highs',async()=>{
 const p=await view();await p.ok('set fib levels to 25, 75');assert.match(await p.ok('resize box to 16 bars'),/16 completed bars.*high 13.*25% = 11, 75% = 7/);
});
test('shift and undo redo restore both the window and extreme candles',async()=>{
 const p=await view();const shifted=await p.ok('shift box 1 candle earlier');assert.match(shifted,/09:13:20 to .*04:13:20/);
 assert.equal(await p.ok('undo box edit'),p.preview);assert.equal(await p.ok('redo box edit'),shifted);
});
test('direction reversal keeps chronological wick locations in place',async()=>{
 const p=await view();assert.match(await p.ok('reverse fib'),/chronological high to low.*61.8% = 8.82/);
 await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('lineTo')[0],['lineTo',185,95]);
});
test('invalid size or manual price substitution preserves paired preview',async()=>{
 const p=await view();for(const q of ['use 1 bar','use 301 candles','move end to high','remove the fib'])assert.equal((await p.ask(q)).ok,false,q);
 assert.equal(await p.ok('review direction'),p.preview);
});
test('forming wick excluded and full box history guarded outside anchor segment',async()=>{
 const p=page();p.bars.at(-1).high=999;assert.doesNotMatch(await p.ok(cmd),/999/);
 p.bars.at(-1).high=2000;await p.ok(approve);p.paint();assert.equal(p.opsFor('rect').length,1);
 p.ops.length=0;p.bars[198].high++;p.paint();assert.equal(p.opsFor('rect').length,0);
});
test('missing interval or flat history refuses the combined plan',async()=>{
 const p=page();p.bars.splice(190,1);assert.equal((await p.ask(cmd)).ok,false);
 const flat=page();for(const b of flat.bars)Object.assign(b,{open:1,high:1,low:1,close:1});assert.equal((await flat.ask(cmd)).ok,false);
});
test('panel, deadline, rollover and non-anchor revisions block the whole overlay',async()=>{
 for(const change of [p=>p.state.activeChart=2,p=>p.setNow(31000),p=>p.bars.at(-1).time++,p=>p.bars[198].low--]){
 const p=await view();change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('change during attachment rolls back every component',async()=>{
 const p=await view();p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars[181].high++};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
