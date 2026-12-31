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

const times='from 2023-11-22 12:13:20 to 17:13:20 UTC';
test('combined range accepts two historical bounds and ignores greater later extremes',async()=>{
 const p=page();p.bars[190].high=500;
 assert.match(await p.ok('draw a box '+times+' and add a Fibonacci retracement'),/6 completed bars inclusive.*high 15.*low 5.*61.8% = 11.18/);
 assert.equal(p.layers.length,0);await p.ok(approve);p.paint();
 assert.deepEqual(p.opsFor('rect'),[['rect',182,85,5,10]]);
 assert.equal(p.opsFor('lineTo').filter(o=>o[1]===187).length,7);
 assert.match(await p.ok('what happened after the box'),/12 completed bars after/);
});
test('relative historical window supports explicit reverse direction',async()=>{
 const p=page();assert.match(await p.ok('box between eighteen bars ago and thirteen bars ago with a fib from low to high'),/6 completed bars.*61.8% = 8.82/);
});
test('convert a pending wick box and undo the conversion',async()=>{
 const p=page();await p.ok('draw a box '+times);
 assert.match(await p.ok('add a fib to that box'),/Range box.*6 completed bars.*61.8% = 11.18/);
 assert.match(await p.ok('undo box edit'),/Wick box/);
 assert.match(await p.ok('redo box edit'),/Range box/);
 assert.equal(p.layers.length,0);
});
test('gaps and a forming endpoint cannot be hidden by a combined request',async()=>{
 const p=page();p.bars[183].time++;
 assert.equal((await p.ask('box '+times+' with a fib')).ok,false);
 assert.equal((await p.ask('box from 18 bars ago to 0 bars ago and add a fib')).ok,false);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
