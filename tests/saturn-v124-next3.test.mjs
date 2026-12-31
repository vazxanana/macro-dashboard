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
function gap(at=180){const p=page();for(const b of p.bars.slice(at))b.time+=3600;return p;}
const issues='review range issues',before='use bars before the gap',after='use bars after the gap';
test('selected supply evidence includes neighbors, body and confirmation closes',async()=>{
 const p=await view();assert.match(await p.ok('why that supply zone?'),/Selected supply.*open 12, high 15, low 10, close 11.*Neighbor highs 11, 11, 11, 11.*Body edge 12.*Next closes 10 and 9/);
 assert.equal(p.layers.length,0);
});
test('early displacement still needs second neighbor',async()=>{
 const p=page();Object.assign(p.bars[183],{close:9});await p.ok(cmd);
 assert.match(await p.ok('what confirmed supply?'),/Displacement at .*13:13:20 UTC.*no earlier than .*14:13:20 UTC/);
});
test('demand invalidation states close threshold and exact cutoff',async()=>{
 const p=await view();assert.match(await p.ok('what would invalidate the demand zone?'),/strictly below 5.*through 2023-11-23 05:13:20 UTC/);
});
test('failed close at equality explained without authorizing',async()=>{
 const p=page();p.bars[184].close=10;assert.equal((await p.ask(cmd)).ok,false);
 assert.match(await p.ok('why no supply?'),/Next closes 10 and 10.*strictly below 10.*Equality/);
 assert.equal((await p.ask(approve)).ok,false);
});
test('outer wick missing from pivot',async()=>{
 const p=page();p.bars[182].open=15;await p.ask(cmd);
 assert.match(await p.ok('why is there no supply?'),/No outer wick beyond the body edge 15/);
});
test('equal neighboring peak disqualifies pivot',async()=>{
 const p=page();p.bars[183].high=15;await p.ask(cmd);
 assert.match(await p.ok('why not supply?'),/No strict pivot.*15/);
});
test('missing left context stays inside original window',async()=>{
 const p=page();await p.ask(cmd.replace('20','18'));
 assert.match(await p.ok('why no supply'),/0 earlier and 17 later/);
 assert.match(await p.ok('extend start by 2 bars'),/20 completed bars.*supply #1.*demand #1/);
});
test('historical short window shows deficit and extends from same start',async()=>{
 const p=page();await p.ask('mark high low supply demand fib from 40 bars ago to 32 bars ago');
 assert.match(await p.ok(issues),/Need 1 more completed bar for zones/);
 await p.ok('use 20 bars keeping the start');await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('rect')[0],['rect',160,85,19,10]);
});
test('same end resize does not snap to newest candle',async()=>{
 const p=page();await p.ask('mark high low supply demand fib from 29 bars ago to 21 bars ago');
 await p.ok('use 20 bars keeping the end');await p.ok(approve);p.paint();assert.equal(p.opsFor('rect')[0][1],160);
});
test('gap reports both continuous sections and blocks approval',async()=>{
 const p=gap();const r=await p.ask(long);assert.equal(r.ok,false);assert.match(r.text,/2 continuous sections.*20 bars from .*20 bars from .*No bars filled/);
 assert.match(await p.ok('show available windows'),/Scope unchanged/);assert.equal((await p.ask(approve)).ok,false);
});
test('explicit before and after decisions rederive all coordinates',async()=>{
 for(const [q,x] of [[before,160],[after,181]]){const p=gap();await p.ask(long);await p.ok(q);await p.ok(approve);p.paint();
 assert.deepEqual(p.opsFor('rect').map(r=>r[1]),[x,x+2,x+5]);}
});
test('ambiguous gap choice requires exact limits',async()=>{
 const p=gap();for(const b of p.bars.slice(190))b.time+=3600;await p.ask(long);
 assert.match((await p.ask(after)).text,/exact endpoints/);assert.equal((await p.ask(approve)).ok,false);
});
test('zero-anchor correction updates custom prices and can be undone',async()=>{
 const p=await view();await p.ok('set fib levels to 20%, 80%');await p.ok('put zero at the high');
 assert.match(await p.ok('where is zero?'),/0% at high 15, 100% at low 5.*Reverses/);
 assert.match(await p.ok(overlap),/20% at 13/);
 assert.match(await p.ok('undo plan edit'),/20% = 7/);
});
test('explicit 100 percent anchor disarms earlier approval',async()=>{
 const p=await view(),queued=p.plan(approve);await p.ok('set 100% to the low');
 assert.equal((await tasks.run(queued,p.env)).ok,false);await p.ok(approve);
 assert.match(await p.ok('explain approved range orientation'),/0% at high 15/);
});
test('invalid extensions leave last valid preview untouched',async()=>{
 const p=await view();assert.match((await p.ask('extend end by 1 candle')).text,/original window is unchanged/);
 assert.match(await p.ok('review range plan'),/20 completed bars/);
});
test('approved pivot evidence does not borrow later prices',async()=>{
 const p=page();await p.ok('mark high low supply demand fib from 40 bars ago to 21 bars ago');await p.ok(approve);
 p.bars[197].high=100;assert.match(await p.ok('show approved range supply evidence'),/high 15.*through 2023-11-22 09:13:20 UTC/);
 p.bars[162].high=16;assert.equal((await p.ask('show approved range supply evidence')).ok,false);
});
test('new evidence or different panel invalidates incomplete recovery',async()=>{
 for(const change of [p=>p.state.activeChart++,p=>p.bars[166].close++,p=>p.setNow(31000)]){
 const p=gap();await p.ask(long);change(p);assert.equal((await p.ask(before)).ok,false);assert.equal(p.layers.length,0);}
});
test('a qualifying side can be inspected while its counterpart is unresolved',async()=>{
 const p=page();p.bars[184].close=10;await p.ask(cmd);
 assert.match(await p.ok('why that demand?'),/supply #1 unavailable.*Selected demand.*Next closes 10 and 11/);
 assert.equal((await p.ask(approve)).ok,false);
});
test('trim one endpoint and restore with plan undo',async()=>{
 const p=await view();assert.match(await p.ok('trim end by 3 bars'),/17 completed bars.*02:13:20 UTC/);
 assert.match(await p.ok('undo plan edit'),/20 completed bars.*05:13:20 UTC/);
});
