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
const plan=cmd+' and watch confluence',confirm='confirm confluence watch',review='review confluence watch',inspect='inspect confluence watch',watch='watch range confluence';
function append(p,close,high=close+0.5,low=close-0.5){
 const b=p.bars.at(-1);Object.assign(b,{open:close,close,high,low});p.bars.push({...b,time:b.time+3600});
}
const poll=p=>tasks.pollZoneWatch(p.env);
async function drawn(q=plan){const p=page();p.preview=await p.ok(q);p.receipt=await p.ok(approve);return p;}
async function live(q=plan){const p=await drawn(q);await p.ok(confirm);return p;}
const first='explain first confluence signal',latest='show latest confluence event',next='next confluence event',since='what happened since that confluence event',list='list confluence events';
async function sample(prices=[13,11,7,10,14]){
 const p=await live();for(const n of prices)append(p,n);
 let view={from:21,to:45};p.moves=[];const scale=p.cx.chart.timeScale();
 scale.getVisibleLogicalRange=()=>({...view});scale.setVisibleLogicalRange=v=>{p.moves.push(v);view={...v};};
 p.pan=()=>view={from:11,to:50};return p;
}
test('event list starts after activation with original numbering independent of polling',async()=>{
 const p=await drawn(cmd);append(p,13);await p.ok(watch);await p.ok(confirm);
 assert.match(await p.ok(list),/No events/);append(p,7);assert.match(await p.ok(list),/1 event,.*\n#1 .*07:13:20 UTC • demand/);assert.match(poll(p),/demand/);
});
test('exact candle and preceding close identify the crossed level',async()=>{
 const p=await sample();assert.match(await p.ok(first),/06:13:20 UTC.*78.6% = 12.86.*Zone 12 to 15.*Previous close 10 at .*05:13:20 UTC.*open 13, high 13.5, low 12.5, close 13/);
 assert.equal(p.moves.length,0);
});
test('price jump does not imply a traded touch',async()=>{
 const p=await sample([14]);assert.match(await p.ok(first),/outside the candle range.*no touch inferred/);
});
test('numbered event selected after truncated list',async()=>{
 const p=await sample(Array.from({length:10},(_,i)=>i%2?7:13));
 const text=await p.ok(list);assert.match(text,/#3 .*08:13:20 UTC/);assert.doesNotMatch(text,/#1 /);
 assert.match(await p.ok('inspect #2 confluence event'),/07:13:20 UTC.*demand/);
});
test('side filter survives relative steps and preserves selection at end',async()=>{
 const p=await sample();await p.ok('inspect first supply confluence signal');assert.match(await p.ok(next),/10:13:20 UTC.*supply/);
 assert.equal((await p.ask(next)).ok,false);assert.match(await p.ok('previous confluence signal'),/06:13:20 UTC.*supply/);
});
test('since summary gives dated extremes, elapsed bars and close change',async()=>{
 const p=await sample();await p.ok(first);assert.match(await p.ok('what happened since then?'),/4 later completed bars.*13 → 14 .*change 1.*High 14.5 at .*10:13:20 UTC, low 6.5 at .*08:13:20 UTC/);
});
test('exit and first return use original bounds',async()=>{
 const p=await sample();await p.ok(first);assert.match(await p.ok(since),/Inside or edge closes 1.*First outside close 11 at .*07:13:20 UTC.*First return close 14 at .*10:13:20 UTC/);
});
test('specific horizon clips later evidence and reports short history',async()=>{
 const p=await sample();await p.ok(first);const short=await p.ok(since+' over 2 bars');assert.match(short,/2 of 2.*13 → 7/);assert.doesNotMatch(short,/First return/);
 assert.match(await p.ok(since+' over 10 bars'),/4 of 10.*incomplete/);assert.equal((await p.ask(since+' over 301 bars')).ok,false);
});
test('latest signal excludes forming bar and retains selection after appended close',async()=>{
 const p=await sample();await p.ok(latest);p.bars.at(-1).high=50;assert.match(await p.ok(since),/No later completed/);
 append(p,11);assert.match(await p.ok(since),/same candle, intrabar order unknown/);
});
test('invalidation inspection separates later returns from active signals',async()=>{
 const p=await sample([13,16,14]);assert.match(await p.ok('inspect latest confluence invalidation'),/invalidated by close 16 beyond 15.*Close beyond/);
 assert.match(await p.ok(since),/First return close 14.*original bounds only/);
 assert.match(await p.ok('show latest confluence signal'),/06:13:20 UTC/);
});
test('first missing interval identified with both sides and reason retained',async()=>{
 const p=await sample([13]);p.bars.at(-1).time+=3600;append(p,7);
 assert.match(poll(p),/between .*06:13:20 UTC and .*08:13:20 UTC.*No crossing/);
 assert.match((await p.ask(first)).text,/halted.*06:13:20 UTC.*08:13:20 UTC/);assert.equal(p.moves.length,0);
});
test('selected event rejects corrected history',async()=>{
 const p=await sample();await p.ok(first);p.bars[200].high++;assert.equal((await p.ask(since)).ok,false);
});
test('focus selected then next and restore original view',async()=>{
 const p=await sample();await p.ok(first);assert.match(await p.ok('zoom to selected confluence event'),/06:13:20 UTC.*In focus/);
 assert.match(await p.ok('focus next confluence event'),/08:13:20 UTC.*In focus/);
 await p.ok('restore my chart view');assert.deepEqual(p.moves.at(-1),{from:21,to:45});
});
test('pan after zoom or while queued is preserved',async()=>{
 const p=await sample();const zoom='zoom to first confluence signal',queued=p.plan(zoom);p.pan();
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal(p.moves.length,0);
 await p.ok(zoom);p.pan();assert.match((await p.ask('focus next confluence event')).text,/kept your pan/);assert.equal(p.moves.length,1);
});
test('linked layout can inspect but cannot zoom',async()=>{
 const p=page();p.state.layout=2;await p.ok(plan);await p.ok(approve);await p.ok(confirm);append(p,13);await p.ok(first);
 assert.match((await p.ask('focus selected confluence signal')).text,/linked panels/);
});
test('queued navigation cannot replace later selection',async()=>{
 const p=await sample();await p.ok(first);const queued=p.plan('focus next confluence event');await p.ok(latest);
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('no historical signals borrowed after stopping and restarting',async()=>{
 const p=await sample();await p.ok(first);await p.ok('stop confluence watch');await p.ok(watch);await p.ok(confirm);
 assert.equal((await p.ask(first)).ok,false);assert.equal((await p.ask(since)).ok,false);
});
test('gap at last poll boundary still reports timestamps',async()=>{
 const p=await sample([13]);poll(p);p.bars.at(-1).time+=3600;append(p,7);
 assert.match((await p.ask(since)).text,/Missing or irregular interval between .*06:13:20 UTC and .*08:13:20 UTC/);
});
test('short conversational reference expires, explicit evidence stays available',async()=>{
 const p=await sample();await p.ok(first);p.setNow(62000);
 assert.notEqual(p.plan('what happened since then?')?.[0]?.kind,'timedWickTurn');
 assert.match(await p.ok(since),/4 later completed bars/);
});
