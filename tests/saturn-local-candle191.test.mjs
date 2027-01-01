import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function setup(){
 const p=historyPage();
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 assert.match(await p.ok('show a trade oppurtunity'),/demand/i);
 await p.ok('what if the high was 13 and close was 8 for supply?');
 return p;
}
test('the actual wick and body jointly explain the changed retest checks',async()=>{
 const p=await setup(),before=JSON.stringify(p.bars);
 assert.match(await p.ok('which candle changes mattered?'),/Fewest changes reproducing the same checks • 2.*high \+ close/s);
 assert.match(await p.ok('which changes work alone?'),/No combinations in that category/);
 assert.match(await p.ok('which changes need each other?'),/high \+ close • supply 4\/4/);
 assert.match(await p.ok('what if only the high changed?'),/Isolated scenario • high • supply 3\/4.*touch passes/s);
 assert.match(await p.ok('what if the high stayed the same?'),/Isolated scenario • close • supply 3\/4.*body passes/s);
 assert.equal(JSON.stringify(p.bars),before);
 assert.deepEqual(p.layers,[]);
});
test('range-invalid combinations never receive a score',async()=>{
 const p=await setup();
 await p.ok('change close to 12');
 assert.match(await p.ok('show invalid combinations'),/close • invalid candle range/);
 assert.match(await p.ok('what if only the close changed?'),/invalid candle range/);
 assert.match(await p.ok('compare with the actual candle'),/close 10 → 12/);
});
test('restore, undo and unpin without touching real prices or drawing',async()=>{
 const p=await setup();
 await p.ok('pin this scenario');
 await p.ok('change high to 14');
 await p.ok('change close to 9');
 assert.match(await p.ok('compare this trial with the pinned one'),/high 13 → 14.*close 8 → 9/s);
 assert.doesNotMatch(await p.ok('compare this trial with the previous one'),/high 13 → 14/);
 assert.equal((await p.ask('restore pinned scenario?')).ok,false);
 assert.match(await p.ok('restore pinned scenario'),/high 11 → 13.*close 10 → 8/s);
 assert.match(await p.ok('undo candle change'),/high 11 → 14/);
 await p.ok('unpin scenario');
 assert.equal((await p.ask('show pinned scenario')).ok,false);
 assert.equal((await p.ask('mark that setup')).ok,false);
 assert.deepEqual(p.layers,[]);
});
test('pinning rejects queued comparisons and does not renew the source review',async()=>{
 const p=await setup();
 const stale=tasks.chartRequest('show field effects',p.env).setup();
 await p.ok('pin this scenario');
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 p.setNow(31001);
 assert.equal((await p.ask('show pinned scenario')).ok,false);
});
