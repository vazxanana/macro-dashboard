import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function session(){
 const p=historyPage();
 p.bars[159].open=10;
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok('show a trade oppurtunity');
 assert.match(await p.ok('have we seen this setup before?'),/actual demand.*historical matches/);
 return p;
}
test('use recorded examples without entering a hypothetical trial',async()=>{
 const p=await session(),before=JSON.stringify(p.bars);
 const answer=await p.ok('compare examples 1 and 2');
 assert.match(answer,/Example 1 vs Example 2.*shared candles.*Different verdicts • none/s);
 assert.doesNotMatch(answer,/Next close/);
 assert.match(await p.ok('compare their zones'),/demand .*width/);
 assert.match(await p.ok('compare their candles'),/Open .*high .*low .*close/);
 assert.match(await p.ok('compare their outcomes'),/Next close.*Next close/s);
 assert.match(await p.ok('reverse the example comparison'),/Example 2 vs Example 1/);
 assert.equal((await p.ask('compare examples 1 and 1')).ok,false);
 assert.match(await p.ok('compare their checks'),/Example 2 vs Example 1/);
 assert.match(await p.ok('show nonoverlapping examples'),/no shared candles/);
 assert.match(await p.ok('close example comparison'),/example list is unchanged/);
 assert.equal((await p.ask('compare their outcomes')).ok,false);
 assert.deepEqual(p.layers,[]);
 assert.equal(JSON.stringify(p.bars),before);
});
test('one differing body check is inspectable without revealing the subsequent close',async()=>{
 const p=await session();
 assert.match(await p.ok('show example contrasts'),/body • [1-9]/);
 const answer=await p.ok('find a body contrast for example 1');
 assert.match(answer,/body contrast.*Different verdicts • body/s);
 assert.doesNotMatch(answer,/Next close/);
 const detail=await p.ok('explain their body difference');
 assert.match(detail,/body passed.*body failed/s);
 assert.doesNotMatch(detail,/approach passed/);
 await p.ok('inspect example 2');
 assert.equal((await p.ask('compare their checks')).ok,false);
});
test('queued pairs, revised historical bars and aged samples cannot cross reviews',async()=>{
 const p=await session(),queued=tasks.chartRequest('compare examples 1 and 2',p.env).setup();
 await p.ok('show example contrasts');
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 await p.ok('compare examples 1 and 2');
 p.bars[30].high++;
 assert.match((await p.ask('compare their outcomes')).text,/Earlier candles changed/);
 p.setNow(32000);
 assert.equal((await p.ask('compare their zones')).ok,false);
});
