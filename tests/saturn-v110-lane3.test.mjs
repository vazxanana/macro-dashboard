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
const both='mark both reviewed zones with their invalidation lines';
const commands=(p,k)=>p.ops.filter(o=>o[0]===k);
test('two-zone preview names pivots, rules, separation, and actual retest',async()=>{
 const p=await page();assert.match(await p.ok(both),/panel 1.*Demand 5 to 8.*below 5.*15:13:20 UTC.*Supply 12 to 15.*above 15.*12:13:20 UTC.*4 price units apart.*Only demand.*One drawing/);
 assert.equal(p.layers.length,0);
});
test('both original boxes and invalidation lines end on the evaluated close and undo together',async()=>{
 const p=await page();await p.ok('draw reviewed supply and demand');await p.ok(approve);assert.equal(p.layers.length,1);
 p.paint();assert.deepEqual(commands(p,'rect'),[['rect',185,92,14,3],['rect',182,85,17,3]]);
 assert.deepEqual(commands(p,'moveTo'),[['moveTo',185,95],['moveTo',182,85]]);
 assert.deepEqual(commands(p,'lineTo'),[['lineTo',199,95],['lineTo',199,85]]);
 assert.deepEqual(commands(p,'fillText').map(o=>o[1]),['Demand invalidation • close below 5','Supply invalidation • close above 15']);
 await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('resolves a tie by choosing both without a retest',async()=>{
 const p=await page({low:9,open:10});assert.match(await p.ok(mark),/Which reviewed zone/);
 assert.match(await p.ok('both sides'),/Neither side qualified/);await p.ok(approve);p.paint();assert.equal(commands(p,'rect').length,2);
});
test('single preview can expand without keeping the queued single approval',async()=>{
 const p=await page();await p.ok(mark);const old=p.plan(approve);await p.ok('add the other side');
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);p.paint();assert.equal(commands(p,'rect').length,2);
});
test('narrowing pair preserves chosen side and disarms stale pair approval',async()=>{
 const p=await page();await p.ok(both);const old=p.plan(approve);await p.ok('only supply');
 assert.equal((await tasks.run(old,p.env)).ok,false);await p.ok(approve);p.paint();assert.deepEqual(commands(p,'moveTo'),[['moveTo',182,85]]);
});
test('ambiguous other side cannot silently select a single zone',async()=>{
 const p=await page();await p.ok(both);assert.match((await p.ask('other side')).text,/Both sides are already/);
 await p.ok(approve);p.paint();assert.equal(commands(p,'rect').length,2);
});
test('invalidated side blocks partial pair and offers separate surviving side',async()=>{
 const p=await page({low:3,close:4});await p.ok('mark reviewed supply');
 const answer=await p.ask(both);assert.equal(answer.ok,false);assert.match(answer.text,/Invalidated by a close at 4 below 5.*mark reviewed supply/);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('missing supply distinguished from closing break',async()=>{
 const p=await page();for(const b of p.bars)if(b.high===15)Object.assign(b,{open:10,close:10,high:11,low:9});
 await p.ok(scan);const r=await p.ask(both);assert.equal(r.ok,false);assert.match(r.text,/Supply .*No qualifying zone.*Only demand/);
 assert.doesNotMatch(r.text,/Invalidated by/);assert.equal(p.layers.length,0);
});
test('neither zone available reports both omissions',async()=>{
 const p=await page();for(const b of p.bars)Object.assign(b,{open:10,close:10,high:11,low:9});
 await p.ok(scan);assert.match((await p.ask(both)).text,/Demand .*No qualifying.*Supply .*No qualifying.*Neither side/);
});
test('upgrade from existing zone replaces one layer and undo restores identity',async()=>{
 const p=await page();await p.ok(mark);await p.ok(approve);const old=p.layers[0];
 assert.match(await p.ok(both),/Replace the existing demand/);assert.deepEqual(p.layers,[old]);
 await p.ok(approve);assert.equal(p.layers.length,1);assert.notEqual(p.layers[0],old);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[old]);
});
test('pair precludes duplicate pair or either component',async()=>{
 const p=await page();await p.ok(both);await p.ok(approve);
 for(const q of [both,'mark reviewed demand','mark reviewed supply'])assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.layers.length,1);
});
test('two independent reviewed zones block accidental third drawing',async()=>{
 const p=await page();for(const q of ['mark reviewed demand','mark reviewed supply']){await p.ok(q);await p.ok(approve);}
 assert.equal((await p.ask(both)).ok,false);assert.equal(p.layers.length,2);
});
test('unavailable supply transform suppresses both shapes and recovers',async()=>{
 const p=await page();await p.ok(both);await p.ok(approve);p.cx.series.priceToCoordinate=v=>v===15?null:100-v;
 p.paint();assert.equal(commands(p,'rect').length,0);p.cx.series.priceToCoordinate=v=>100-v;p.paint();assert.equal(commands(p,'rect').length,2);
});
test('upgrade rolls back new pair if detaching the single fails',async()=>{
 const p=await page();await p.ok(mark);await p.ok(approve);const old=p.layers[0],remove=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=l=>{if(l===old)throw Error();remove(l)};await p.ok(both);
 assert.equal((await p.ask(approve)).ok,false);assert.deepEqual(p.layers,[old]);
});
test('both sides share one original expiry, panel and closed history',async()=>{
 for(const change of [p=>p.setNow(31000),p=>p.state.activeChart=2,p=>p.bars[182].high++,p=>p.bars[185].low--,p=>p.bars.at(-1).time++]){
 const p=await page();await p.ok(both);change(p);assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);}
});
test('cancel pair protects the single even when the same pair is restaged',async()=>{
 const p=await page();await p.ok(mark);await p.ok(approve);const old=p.layers[0];await p.ok(both);
 const queued=p.plan(approve);await p.ok('cancel pair preview');await p.ok(both);
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.deepEqual(p.layers,[old]);
});
test('mid-attachment panel change rolls back both sides',async()=>{
 const p=await page();await p.ok(both);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.state.activeChart=2};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('explicit both supply and demand wording keeps both historical edges after ticks',async()=>{
 const p=await page();await p.ok('mark both supply and demand with invalidation lines');p.bars.at(-1).high=999;
 await p.ok(approve);p.paint();assert.equal(commands(p,'rect').length,2);
 p.ops.length=0;p.bars[182].high++;p.paint();assert.equal(commands(p,'rect').length,0);
});
