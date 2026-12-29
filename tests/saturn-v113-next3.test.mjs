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
test('starts after full box instead of earlier diagonal endpoint',async()=>{
 const p=await review([]);assert.match((await p.ask(overview)).text,/No completed candles/);
});
test('summary separates consecutive outside closes and failed breaks from sweeps',async()=>{
 const p=await review();const text=await p.ok(overview);
 assert.match(text,/10 completed bars after the window.*3 closing breaks across 4 outside closes, 2 failed breaks.*4 wick sweeps.*still outside/);
 assert.doesNotMatch(text,/999/);
});
test('first upper wick reports timestamp, OHLC and excursion',async()=>{
 const p=await review();assert.match(await p.ok('first upper wick sweep after the box'),/upper wick sweeps • 2.*2023-11-23 06:13:20 UTC.*high 16.*close 11.*beyond 15 by 1/);
});
test('dual sweep counts each edge without ordering',async()=>{
 const p=await review([[10,17,4,10]]);assert.match(await p.ok(overview),/2 wick sweeps.*Intrabar order unknown/);
});
test('exact equality is a touch and never a sweep or closing break',async()=>{
 const p=await review([[10,15,5,5]]);assert.match(await p.ok(overview),/0 closing breaks.*0 wick sweeps/);
 assert.match(await p.ok('edge touches'),/exact edge touches • 2/);
});
test('outside open returning inside is not a wick sweep',async()=>{
 const p=await review([[16,17,9,10]]);assert.match(await p.ok(overview),/0 closing breaks.*0 wick sweeps/);
});
test('count sustained closes separately and measure the distance beyond the edge',async()=>{
 const p=await review();await p.ok(overview);assert.match(await p.ok('upper confirmed closes'),/upper outside closes • 3/);
 assert.match(await p.ok('first upper breakout'),/upper closing breaks • 2.*close beyond 15 by 1/);
});
test('first failure returns exactly to edge with elapsed bars',async()=>{
 const p=await review();await p.ok(overview);
 assert.match(await p.ok('first failed breakout'),/returned at 2023-11-23 10:13:20 UTC close 15 after 2 bars/);
});
test('one-bar filter separates pending outcome and longer recoveries',async()=>{
 const p=await review();await p.ok(overview);assert.match(await p.ok('failed breaks within 1 bar'),/failed breaks • 1 within 1 bar. Incomplete horizons • 1.*lower/);
 assert.match(await p.ok('failed breaks within 2 bars'),/failed breaks • 2/);
 assert.equal((await p.ask('failed breaks within 0 bars')).ok,false);
});
test('direct opposite close starts a new break without fabricating inside return',async()=>{
 const p=await review([[10,17,9,16],[16,16,2,4]]);assert.match(await p.ok(overview),/2 closing breaks.*0 failed breaks/);
 assert.match(await p.ok('upper breakout'),/opposite break at .*without an inside close/);
});
test('recent returns newest first identify their source candles',async()=>{
 const p=await review();await p.ok(overview);assert.match(await p.ok('recent returns'),/returns • 2.*lower .*13:13:20.*12:13:20.*upper .*10:13:20.*08:13:20/);
});
test('fib contact uses included level and starts after window',async()=>{
 const p=await review();assert.match(await p.ok('fib 50% touches after the box'),/50% touches at 10 • 8.*body contact/);
 assert.equal((await p.ask('fib 33% touches after the box')).ok,false);
});
test('gaps and corrupt OHLC block later evidence',async()=>{
 for(const change of [p=>p.bars.splice(203,1),p=>p.bars[204].low=20]){
 const p=await review();change(p);assert.equal((await p.ask(overview)).ok,false);}
});
test('queued question and follow-up reject corrected history until explicit review',async()=>{
 const p=await review();await p.ok(overview);const queued=p.plan('latest failed break');p.bars[202].high++;
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal((await p.ask('latest failed break')).ok,false);await p.ok(overview);
});
test('panel change, expiry, undo or source revision cannot drift onto another drawing',async()=>{
 for(const change of [p=>p.state.activeChart=2,p=>p.setNow(31000),p=>p.ok('undo Saturn drawing'),p=>p.bars[198].high++]){
 const p=await review();await p.ok(overview);const step=p.plan('latest lower sweep');await change(p);
 assert.equal((await tasks.run(step,p.env)).ok,false);}
});
test('shifted preview supplies history and retains original approval',async()=>{
 const p=await view();await p.ok('shift box 2 bars earlier');const old=p.plan(approve);
 assert.match(await p.ok(overview),/2 completed bars after/);assert.equal(p.layers.length,0);assert.ok((await tasks.run(old,p.env)).ok);
});
