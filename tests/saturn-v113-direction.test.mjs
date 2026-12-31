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

test('natural orientation correction uses the current fib and stays a preview',async()=>{
 const p=await view();assert.match(await p.ok('from low to high'),/61.8% = 8.82/);
 assert.match(await p.ok('can you run it from the high to the low'),/61.8% = 11.18/);
 assert.match(await p.ok('set the Fibonacci from low to high instead'),/61.8% = 8.82/);
 assert.equal(p.layers.length,0);await p.ok(approve);assert.equal(p.layers.length,1);
});
test('a direction phrase alone cannot initiate a combined drawing',async()=>{
 const p=page();assert.notEqual(p.plan('from low to high')?.[0]?.kind,'timedWickTurn');
 await p.ok(cmd);
 for(const q of ['from high to high','from low to high and approve drawing','from low to high then place a trade'])
  assert.notEqual(p.plan(q)?.[0]?.kind,'timedWickTurn');
 assert.equal(p.layers.length,0);
});
