import test from 'node:test';
import assert from 'node:assert/strict';
import {tasks,marked,review} from './helpers/markedZones.mjs';

async function session(){
 const p=await marked(true);
 p.add(10,12);p.add(16,17);p.add(17,18,16,17);p.add(15.5,16);p.add(10,11,8);p.add(4,11,3);
 p.bars.at(-1).high=999;
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok(review);
 return p;
}
const pair='compare first and second supply visits over two candles';
test('compare equal completed windows and anchor either at visit starts or ends',async()=>{
 const p=await session();
 assert.match(await p.ok(pair),/A • supply visit 1.*close 10 → 17.*B • supply visit 2.*close 15.5 → 4/s);
 assert.match(await p.ok('which moved further?'),/B greater by 4.5/);
 assert.match(await p.ok('which had more touches?'),/A greater by 1/);
 assert.match(await p.ok('compare from the end of each visit'),/visit end.*close 16 → 15.5/s);
 assert.match(await p.ok('which closed back inside first'),/A reached an inside close/);
 assert.doesNotMatch(await p.ok('show the comparison candles'),/999/);
 assert.equal(p.layers.length,1);
});
test('protect comparison selection from invalid requests and stale plans',async()=>{
 const p=await session();
 await p.ok('show second supply visit');
 await p.ok('compare this with the previous one over 2 closed bars');
 const old=p.plan('select first compared event');
 assert.match(await p.ok('swap the compared events'),/A • supply visit 1/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 for(const q of ['compare them over 0 candles','compare them over 999 candles','compare them over 3 candles','compare first and first supply visits']){
  assert.equal((await p.ask(q)).ok,false,q);
 }
 assert.match(await p.ok('repeat the event comparison'),/Comparing 2 completed candles.*A • supply visit 1/s);
 await p.ok('select first compared event');
 assert.match(await p.ok('what happened next'),/Close 10 to 16/);
});
test('report shared candles and compare across zones on the original drawing only',async()=>{
 const p=await session();
 await p.ok('compare first and second supply touches over 3 bars');
 assert.match(await p.ok('did the windows overlap?'),/2 shared candles/);
 await p.ok('show first supply touch');
 assert.match(await p.ok('compare this with the first demand touch over 1 bar'),/B • demand touch 1/);
 p.add();
 assert.match((await p.ask('repeat the event comparison')).text,/refresh zone review/);
});
test('comparison cannot extend expiry or silently accept changed closed candles',async()=>{
 for(const change of [p=>p.env.now=()=>121000,p=>p.bars.at(-2).low--,p=>p.state.activeChart++]){
  const p=await session();p.env.now=()=>119000;
  await p.ok(pair);change(p);
  assert.equal((await p.ask('show the comparison candles')).ok,false);
  assert.equal(p.layers.length,1);
 }
});
test('standalone zone questions cannot edit, undo or cancel a pending preview',async()=>{
 const p=await marked(true);
 await p.ask('mark supply and demand zones over the last 30 candles');
 const prior=await p.ask('review zone preview');
 assert.ok(prior.ok);
 for(const q of ['change zone preview to supply?','cancel zone preview?','undo zone preview edit?','keep the wider one?']){
  assert.match((await p.ask(q)).text,/preview unchanged/,q);
  assert.equal((await p.ask('review zone preview')).text,prior.text);
 }
});
