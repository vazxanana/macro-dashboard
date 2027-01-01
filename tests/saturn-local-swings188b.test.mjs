import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function chart(){
 const p=historyPage();
 for(let i=0;i<22;i++)Object.assign(p.bars.at(-1-i),{open:10,close:10,
   high:({0:100,1:30,4:15,8:18,11:40})[i]||11,low:i===6?5:9});
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok('draw a trend line from low 10 candles ago to high 5 candles ago to close 1 candle ago');
 return p;
}
test('compare, explain, apply, undo and keep approval separate',async()=>{
 const p=await chart();
 const list=await p.ok('suggest swing highs for point two');
 assert.match(list,/1\. 15 at 4 bars ago.*2\. 18 at 8 bars ago/s);
 assert.doesNotMatch(list,/30 at|40 at|100 at/);
 assert.match(await p.ok('what if I use swing option two?'),/Preview unchanged.*Added high 8.*lower highs/);
 assert.match(await p.ok('show points'),/Point 2 is high 5/);
 assert.match(await p.ok('use swing option two'),/Point 2 is high 8/);
 assert.match(await p.ok('undo edit'),/Point 2 is high 5/);
 assert.deepEqual(p.layers,[]);
});
test('follow up after an empty search, filter by direction and change price side',async()=>{
 const p=await chart();
 assert.equal((await p.ask('find swing highs for point 2 at strength 20')).ok,false);
 await p.ok('try strength two');
 assert.match(await p.ok('before it'),/1 of 1.*18 at 8/s);
 assert.match(await p.ok('after it'),/1 of 1.*15 at 4/s);
 await p.ok('both sides');
 assert.match(await p.ok('lows instead'),/5 at 6 bars ago/);
 assert.match(await p.ok('explain swing option one'),/higher lows/);
 await p.ok('dismiss swing choices');
 assert.deepEqual(p.layers,[]);
});
test('resorting invalidates a queued choice, and candle changes invalidate the list',async()=>{
 const p=await chart();
 await p.ok('suggest swing highs for the middle point');
 const queued=tasks.planContext('use swing option 1',p.env);
 assert.match(await p.ok('rank by price'),/1\. 18 at 8/);
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.match(await p.ok('sort by strength'),/1\. 18 at 8/);
 p.bars.at(-9).high=19;
 assert.equal((await p.ask('use swing choice 1')).ok,false);
 assert.deepEqual(p.layers,[]);
});
