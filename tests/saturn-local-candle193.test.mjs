import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function session(){
 const p=historyPage();
 p.bars[159].open=10;
 p.bars[179].high=12;
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok('show a trade oppurtunity');
 assert.match(await p.ok('have we seen this setup before?'),/actual demand.*historical matches/);
 return p;
}
async function pair(){
 const p=await session();
 await p.ok('compare examples 1 and 2');
 return p;
}
async function preview(){
 const p=await pair();
 await p.ok('preview example pair with labels');
 return p;
}
test('distinguish chronological order from label order and keep the comparison in sync',async()=>{
 const p=await preview();
 assert.match(await p.ok('inspect example A'),/A • example 1 • later candle.*Open.*demand.*body passed/s);
 assert.match(await p.ok('replace the earlier candle with example three'),/B • example 2 → example 3/);
 assert.match(await p.ok('compare their zones'),/Example 1 vs Example 3/);
 assert.match(await p.ok('swap the example labels'),/A • example 3.*B • example 1/s);
 assert.match(await p.ok('which candles are included'),/Earlier • example 3.*intervening candles excluded/);
 assert.match(await p.ok('move point B to example 2'),/B • example 1 → example 2/);
 assert.deepEqual(p.layers,[]);
});
test('hypothetical revisions never authorise a new drawing',async()=>{
 const p=await preview();
 assert.match(await p.ok('what if we changed A to example 3?'),/Illustration only.*A • example 3/s);
 assert.match(await p.ok('use a channel instead?'),/Illustration only/);
 assert.match(await p.ok('review example preview'),/labels.*A • example 1/s);
 assert.deepEqual(p.layers,[]);
});
test('edit history covers style, selection and reversal, preserving independent undo',async()=>{
 const p=await preview();
 await p.ok('replace A with example 3');
 await p.ok('use a channel instead');
 assert.match(await p.ok('what changed in this preview'),/labels → a channel/);
 assert.match(await p.ok('explain this example drawing'),/High and low channel/);
 assert.match(await p.ok('undo example edit'),/labels.*A • example 3/s);
 assert.match(await p.ok('redo example edit'),/channel.*A • example 3/s);
 assert.match(await p.ok('show example edit history'),/1\. A example 1.*Current • A example 3/s);
 assert.match(await p.ok('restore original example preview'),/labels.*A • example 1/s);
 await p.ok('approve drawing');
 assert.equal(p.layers.length,1);
 await p.ok('undo Saturn drawing');
 assert.deepEqual(p.layers,[]);
});
test('invalid replacements suspend approval until an explicit resolution',async()=>{
 const p=await preview(),queued=tasks.planContext('approve drawing',p.env);
 assert.match((await p.ask('replace B with example 1')).text,/same candle.*Approval paused/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.match(await p.ok('keep the previous example preview'),/Kept A example 1/);
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.deepEqual(p.layers,[]);
 await p.ok('approve drawing');
 assert.equal(p.layers.length,1);
});
test('corrections cannot extend a preview or change another panel',async()=>{
 for(const change of [p=>p.setNow(31001),p=>p.state.activeChart=2,p=>p.bars[4].high++]){
  const p=await preview();
  p.setNow(28000);
  await p.ok('replace A with example 3');
  change(p);
  assert.equal((await p.ask('undo example edit')).ok,false);
  assert.deepEqual(p.layers,[]);
 }
});
