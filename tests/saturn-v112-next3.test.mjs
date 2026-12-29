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
const summary='show wick fib 50% history',after=' after the second anchor';
async function approved(){
 const p=await view();await p.ok(approve);return p;
}
test('window summary counts touch runs, strict side changes and equal closes separately',async()=>{
 const p=await view();assert.match(await p.ok(summary),/50% = 10 .*4 completed candles inside.*4 touches across 1 visit.*0 up and 1 down.*1 close on level/);
});
test('downward crossing bridges equal close with exact prior and crossing evidence',async()=>{
 const p=await approved();assert.match(await p.ok('show down crossings at wick fib 50%'),/1 matching closing cross.*down from .*12:13:20 UTC close 11 to .*14:13:20 UTC.*close 9.*1 intervening equal close/);
 assert.match(await p.ok('up crossings'),/0 matching closing crosses/);
});
test('wick and body inspection distinguishes boundary touch and underlying prices',async()=>{
 const p=await view();assert.match(await p.ok('wick touches at wick fib 50%'),/2 matching touches.*15:13:20 UTC.*high 10.*wick only/);
 assert.match(await p.ok('body touches at that level'),/2 matching touches.*14:13:20 UTC.*body contact/);
});
test('first and last touches have distinct UTC dates',async()=>{
 const p=await view();assert.match(await p.ok('first touch at wick fib 50%'),/in total. 2023-11-22 12:13:20/);
 assert.match(await p.ok('when did price last touch that level'),/in total. 2023-11-22 15:13:20/);
});
test('direct level inspection enables recent three touches newest first',async()=>{
 const p=await view();await p.ok('inspect wick fib 50%');const r=await p.ok('recent touches');
 assert.match(r,/in total. .*15:13:20 UTC.*14:13:20 UTC.*13:13:20 UTC/);assert.equal(r.split('open ').length,4);
});
test('adjacent touches collapse to a run and sample-end run remains bounded',async()=>{
 const p=page();Object.assign(p.bars[183],{low:11,high:13,open:12,close:11});await p.ok(line);await p.ok(fib);
 assert.match(await p.ok('recent visits at wick fib 50%'),/2 runs.*14:13:20 UTC through .*15:13:20 UTC .*2 candles through sample end.*1 candle/);
});
test('strict sides can change across a price gap without any touch on the new bar',async()=>{
 const p=page();Object.assign(p.bars[183],{open:8,close:9,low:7,high:9});await p.ok(line);await p.ok(fib);
 assert.match(await p.ok('show gaps at wick fib 50%'),/1 close-side gap without a touch.*down from .*close 11.*close 9.*no touch/);
});
test('nearest and farthest close evidence identifies ties and signs',async()=>{
 const p=await view();assert.match(await p.ok('nearest close to wick fib 50%'),/13:13:20 UTC .*on level/);
 assert.match(await p.ok('farthest close from that level'),/Earliest of 3 tied closes.*close 11.*1 price unit above/);
 assert.match(await p.ok('how far was the last close from that level'),/close 9.*1 price unit below/);
});
test('custom and reversed percentages measure the active price',async()=>{
 const p=await view(custom);assert.match(await p.ok('show wick fib 25% touches'),/25% = 7.5.*1 matching touch/);
 await p.ok('flip the fib');assert.match(await p.ok('show wick fib 25% touches'),/25% = 12.5.*12:13:20 UTC.*wick only/);
 assert.equal((await p.ask('show wick fib 61.8% history')).ok,false);
});
test('trailing windows exclude an older strict side and preserve scope on follow-up',async()=>{
 const p=await approved();assert.match(await p.ok(summary+' over last 2 bars'),/2 completed candles.*0 up and 0 down/);
 assert.match(await p.ok('latest crossing'),/2 completed candles.*0 matching closing crosses/);
 assert.equal((await p.ask(summary+' over last 5 bars')).ok,false);
});
test('post-anchor query excludes forming bars and reports exact up crossing',async()=>{
 const p=await approved();p.bars.at(-1).close=999;
 const r=await p.ok('up crossings at wick fib 50%'+after);
 assert.match(r,/14 completed candles after.*1 matching closing cross.*up from .*15:13:20 UTC close 9.*17:13:20 UTC.*close 11/);
 assert.doesNotMatch(r,/999/);assert.match(await p.ok('nearest close'),/14 completed candles after.*Earliest of 13 tied closes/);
});
test('post-anchor analysis rejects missing intervals and invalid prices',async()=>{
 for(const change of [p=>p.bars.splice(190,1),p=>p.bars[192].high=0]){
 const p=await approved();change(p);assert.equal((await p.ask(summary+after)).ok,false);assert.match(await p.ok(summary),/4 completed candles inside/);}
});
test('last completed anchor cannot borrow the forming candle',async()=>{
 const p=await view();await p.ok('move end to low at 2023-11-23 05:13:20');assert.match((await p.ask(summary+after)).text,/No completed candles/);
});
test('queued and contextual post-anchor evidence reject revisions until explicitly refreshed',async()=>{
 const p=await approved();await p.ok(summary+after);const queued=p.plan(summary+after);p.bars[190].high++;
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal((await p.ask('nearest close')).ok,false);await p.ok(summary+after);
});
test('queued follow-up cannot drift onto a different level, chart or expired context',async()=>{
 for(const change of [p=>p.ok('show wick fib 61.8% history'),p=>p.state.activeChart=2,p=>p.setNow(31000),p=>p.bars[183].high++]){
 const p=await approved();await p.ok(summary);const old=p.plan('recent touches');await change(p);
 assert.equal((await tasks.run(old,p.env)).ok,false);}
});
test('read-only history never replaces approval, creates drawings or extends deadline',async()=>{
 const p=await view();const old=p.plan(approve);await p.ok(summary);await p.ok('latest crossing');assert.equal(p.layers.length,0);
 assert.ok((await tasks.run(old,p.env)).ok);assert.equal(p.layers.length,1);
 const q=await view();q.setNow(30999);await q.ok(summary);q.setNow(31000);assert.equal((await q.ask(approve)).ok,false);
});
