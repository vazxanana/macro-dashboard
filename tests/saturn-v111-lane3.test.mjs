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
test('time box reports distinct extrema dates and original inclusive count',async()=>{
 const p=page();assert.match(await p.ok(box),/6 completed bars inclusive.*high 15 at 2023-11-22 12:13:20 UTC.*low 5 at 2023-11-22 15:13:20 UTC/);assert.equal(p.layers.length,0);
});
test('approved box spans time endpoints even when extreme occurs inside',async()=>{
 const p=page();await p.ok(box);await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('rect'),[['rect',182,85,5,10]]);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('upper to lower wick line uses two real timestamps and precise decimals',async()=>{
 const p=page();p.bars[182].high=15.12345678912;assert.match(await p.ok(line),/high 15.12345678912.*→ low 5/);
 await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('moveTo'),[['moveTo',182,100-15.12345678912]]);
 assert.deepEqual(p.opsFor('lineTo'),[['lineTo',185,95]]);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('cross-day low endpoints use full dates',async()=>{
 const p=page();assert.match(await p.ok('connect lows between 2023-11-22 23:13:20 and 2023-11-23 02:13:20 UTC'),/4 completed bars.*low 9.*→ low 9/);
});
test('minute precision supports exact minute opens',async()=>{
 const p=page();for(const b of p.bars)b.time-=20;
 assert.match(await p.ok('connect highs from 2023-11-22 12:13 to 15:13'),/high 15 at .*12:13:00 UTC.*high 10/);
});
test('move one endpoint by time and wick without changing the other',async()=>{
 const p=page();await p.ok(line);assert.match(await p.ok('move the second anchor to high at 17:13:20'),/high 15.*→ high 11 at .*17:13:20/);
 assert.match(await p.ok('set start to low'),/low 10.*→ high 11/);
});
test('shifting the box recomputes extremes without changing span',async()=>{
 const p=page();await p.ok(box);assert.match(await p.ok('shift box by 1 candle later'),/6 completed bars.*high 11.*first of 5 equal wicks.*low 5/);
});
test('single-edge shift changes count and rescans extrema',async()=>{
 const p=page();await p.ok(box);assert.match(await p.ok('move end 3 bars earlier'),/3 completed bars.*low 9/);
});
test('convert interval between lines and box with undo and redo',async()=>{
 const p=page();await p.ok(box);assert.match(await p.ok('use highs'),/high 15.*→ high 11/);
 assert.match(await p.ok('use lows'),/low 10.*→ low 9/);assert.match(await p.ok('undo wick edit'),/high 15.*→ high 11/);
 assert.match(await p.ok('redo time edit'),/low 10.*→ low 9/);assert.match(await p.ok('make it a wick box'),/Wick box.*low 5/);
});
test('invalid edit keeps exact accepted revision and readback',async()=>{
 const p=page();await p.ok(line);assert.equal((await p.ask('move end to 11:13:20')).ok,false);
 assert.match(await p.ok('read back the endpoints'),/high 15.*→ low 5/);await p.ok(approve);
});
test('missed times, impossible dates, reversed dates and forming endpoint refused',async()=>{
 for(const q of [box.replace('12:13:20','12:13:21'),box.replace('11-22','02-30'),box.replace('17:13','11:13'),box.replace('17:13:20','2023-11-23 06:13:20')]){
 const p=page();assert.equal((await p.ask(q)).ok,false);assert.equal(p.layers.length,0);}
});
test('gaps, duplicate times and malformed prices cannot form a range',async()=>{
 for(const change of [p=>p.bars.splice(184,1),p=>p.bars[184].time=p.bars[183].time,p=>p.bars[185].low=20]){
 const p=page();change(p);assert.equal((await p.ask(box)).ok,false);}
});
test('saved approval cannot drift to new wick or a restaged window',async()=>{
 const p=page();await p.ok(box);const old=p.plan(approve);await p.ok('use highs');
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok('cancel window preview');await p.ok(box);
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);
});
test('corrections never renew original approval deadline',async()=>{
 const p=page();await p.ok(line);p.setNow(30000);await p.ok('use lows');p.setNow(31000);assert.equal((await p.ask(approve)).ok,false);
});
test('changed panel, hidden state, history and clock rollover block approval',async()=>{
 for(const change of [p=>p.state.activeChart=2,p=>p.cx.visible=()=>false,p=>p.bars[184].high++,p=>p.bars.at(-1).time++]){
 const p=page();await p.ok(box);change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('tick changes preserve approval and later edits to the selected bars hide the snapshot',async()=>{
 const p=page();await p.ok(line);p.bars.at(-1).high=999;await p.ok(approve);p.paint();assert.equal(p.opsFor('lineTo').length,1);
 p.ops.length=0;p.bars[183].high++;p.paint();assert.equal(p.opsFor('lineTo').length,0);
});
test('synchronous interval change rolls back the layer',async()=>{
 const p=page();await p.ok(box);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.state.frame='5m'};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
