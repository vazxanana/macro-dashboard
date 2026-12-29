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

test('historical box uses the two requested closed offsets',async()=>{
 const p=page();assert.match(await p.ok('draw a box from 18 bars ago to 13 bars ago'),/6 completed bars inclusive.*high 15.*low 5/);
 assert.equal(p.layers.length,0);await p.ok(approve);p.paint();
 assert.deepEqual(p.opsFor('rect'),[['rect',182,85,5,10]]);
});
test('spoken quantities and a revised end still identify the same candles',async()=>{
 const p=page();await p.ok('connect the highs between eighteen candles ago and thirteen candles ago');
 await p.ok('set end to low');await p.ok(approve);p.paint();
 assert.deepEqual(p.opsFor('moveTo'),[['moveTo',182,85]]);
 assert.deepEqual(p.opsFor('lineTo'),[['lineTo',187,91]]);
});
test('latest completed endpoint excludes the forming bar',async()=>{
 const p=page();p.bars.at(-1).low=-150;
 assert.match(await p.ok('connect lows from 15 bars ago through the latest completed bar'),/15 completed bars inclusive.*low 5.*low 7/);
 await p.ok(approve);p.paint();assert.deepEqual(p.opsFor('lineTo'),[['lineTo',199,93]]);
});
test('ambiguous, reversed and unavailable offsets cannot be approved',async()=>{
 for(const [a,b] of [[1,2],[3,3],[10,0],[201,1],[301,1],['05',2]]){
 const p=page();assert.match((await p.ask('box from '+a+' bars ago to '+b+' bars ago')).text,/older first/);
 await p.ask(approve);assert.equal(p.layers.length,0);
 }
});
test('new candle requires fresh review even though relative positions exist',async()=>{
 const p=page();await p.ok('box from 10 bars ago to one bar ago');
 p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
 await p.ask(approve);assert.equal(p.layers.length,0);
});
