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
async function view(q=line){const p=page();await p.ok(q);return p;}
test('preview anchor audit keeps exact saved approval valid',async()=>{
 const p=await view(),queued=p.plan(approve);assert.match(await p.ok('inspect wick anchors'),/Preview.*high 15 at .*→ low 5 at .*selected endpoint wicks/);
 assert.equal(p.layers.length,0);assert.ok((await tasks.run(queued,p.env)).ok);assert.equal(p.layers.length,1);
});
test('slope uses three intervals across four bars with signed hourly rate',async()=>{
 const p=await view();assert.match(await p.ok('what is the slope'),/Falling from 15 to 5 over 3 intervals.*-3.33333333333 price units per bar, -3.33333333333 per hour/);
});
test('distance reports elapsed seconds and signed percentage',async()=>{
 const p=await view();assert.match(await p.ok('how far apart are the anchors'),/10800 seconds.*-10 price units .-66.6666666667%/);
});
test('midpoint between candle opens is identified explicitly',async()=>{
 const p=await view();assert.match(await p.ok('where is the midpoint'),/10 at 2023-11-22 13:43:20 UTC between candle opens/);
});
test('interior nearest and farthest ignore endpoints and distinguish missed wicks',async()=>{
 const p=await view();assert.match(await p.ok('nearest completed candle'),/0.666666666667.*Candle 3.*above, no contact/);
 assert.match(await p.ok('which close was farthest'),/Candle 2.*below, no contact/);
});
test('historical price on a chosen candle and exact time agree',async()=>{
 const p=await view();await p.ok(approve);
 const text=await p.ok('inspect candle 2');assert.match(text,/Approved.*high 11.*close 10.*line 11.6666666667/);
 assert.equal(await p.ok('what was the line price at 2023-11-22 13:13:20 UTC'),text);
 assert.equal((await p.ask('inspect candle 5')).ok,false);assert.equal((await p.ask('inspect candle at 2023-11-22 13:13:21 UTC')).ok,false);
});
test('body and wick contacts counted separately from anchor touches',async()=>{
 const p=page();p.bars[183].high=12;p.bars[184].low=8;p.bars[184].open=8;await p.ok(line);
 assert.match(await p.ok('show wick contacts'),/1 body contact, 1 wick only, 0 missed/);
});
test('close-side crossing returns two real candles and direction',async()=>{
 const p=await view();assert.match(await p.ok('which closes crossed the line'),/1 close-side change .*Latest up.*Candle 2.*below.*Candle 3.*above/);
});
test('level intersection distinguishes exact anchor and between-candle point from outside range',async()=>{
 const p=await view();assert.match(await p.ok('where does the line cross 10'),/between Candle 2.*Candle 3.*50%/);
 assert.match(await p.ok('where does the line cross 5'),/at Candle 4/);
 assert.match(await p.ok('distance from price 17'),/Outside the segment.*endpoint 15, distance 2/);
});
test('flat line overlap, distance and no interior bars',async()=>{
 const p=await view('connect highs from 2023-11-22 13:13:20 to 14:13:20');
 assert.match(await p.ok('what is the slope'),/Flat/);assert.match(await p.ok('compare wick line with 11'),/entire flat segment/);
 assert.match(await p.ok('compare wick line with 12'),/Distance 1/);assert.equal((await p.ask('which close was closest')).ok,false);
});
test('box height, center and chosen price measure both edges',async()=>{
 const p=await view(box);assert.match(await p.ok('how tall is the wick box'),/Height 10/);
 assert.match(await p.ok('show the wick midpoint'),/midpoint 10, 5/);
 assert.match(await p.ok('compare wick box to 7'),/2 above the floor and 8 below/);
 assert.match(await p.ok('distance to price 18'),/3 above the ceiling/);
 assert.equal((await p.ask('what is the slope')).ok,false);
});
test('box close position and touch evidence use original window',async()=>{
 const p=await view(box);assert.match(await p.ok('inspect candle 3'),/close 9.*4 above floor 5.*6 below ceiling 15.*40%/);
 assert.match(await p.ok('show box edge touches'),/Ceiling 15 .*candle 1.*Floor 5 .*candle 4/);
});
test('tied nearest evidence reports deterministic first match',async()=>{
 const p=await view(box);assert.match(await p.ok('nearest close to the wick box'),/Earliest of 4 tied closes. Candle 1/);
});
test('approved question during another preview never changes either drawing',async()=>{
 const p=await view();await p.ok(approve);await p.ok(box);
 assert.match(await p.ok('approved wick drawing, what is the slope'),/Approved.*Falling/);
 assert.match(await p.ok('preview wick drawing, show the wick midpoint'),/Preview.*Box/);
 assert.equal(p.layers.length,1);await p.ok(approve);assert.equal(p.layers.length,2);
 assert.match(await p.ok('approved wick drawing #1, what is the slope'),/Falling/);
 assert.equal((await p.ask('approved wick drawing #3, what is the slope')).ok,false);
});
test('appended bars leave end evidence fixed but historical correction blocks report',async()=>{
 const p=await view();await p.ok(approve);const q='where did the last candle close',before=await p.ok(q);
 p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600,close:900,high:900});assert.equal(await p.ok(q),before);
 p.bars[183].high++;assert.equal((await p.ask(q)).ok,false);assert.equal(p.layers.length,1);
});
test('stale preview questions cannot follow a revision or renew expiry',async()=>{
 const p=await view();const old=p.plan('inspect wick anchors');await p.ok('use highs');
 assert.equal((await tasks.run(old,p.env)).ok,false);p.setNow(30999);await p.ok('inspect wick anchors');
 p.setNow(31000);assert.equal((await p.ask(approve)).ok,false);
});
test('queued approved answer blocked on undo, hidden chart, panel switch or expiry',async()=>{
 for(const change of [p=>p.ok('undo Saturn drawing'),p=>p.cx.visible=()=>false,p=>p.state.activeChart=2,p=>p.setNow(31000)]){
 const p=await view();await p.ok(approve);const step=p.plan('inspect wick anchors');await change(p);
 assert.equal((await tasks.run(step,p.env)).ok,false);}
});
