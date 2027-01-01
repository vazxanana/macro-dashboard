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
test('inspect relative candles with crossing and range contact kept distinct',async()=>{
 const p=await session();await p.ok(pair);
 const first=await p.ok('where did they diverge?');
 assert.match(first,/Comparison candle 1 of 2.*A • .*beyond outer edge.*B • .*approach side.*Close positions differ.*Range contact differs/s);
 const late=p.plan('next difference');
 assert.match(await p.ok('next different close'),/Comparison candle 2.*Same range contact status/s);
 assert.equal((await tasks.run(late,p.env)).ok,false);
 assert.equal((await p.ask('next comparison candle')).ok,false);
 assert.match(await p.ok('current comparison candle'),/Comparison candle 2/);
 assert.match(await p.ok('previous different touch'),/Comparison candle 1/);
 assert.equal((await p.ask('show comparison candle 0')).ok,false);
 assert.equal((await p.ask('show comparison candle 3')).ok,false);
 assert.doesNotMatch(await p.ok('current comparison candle'),/999/);
 assert.equal(p.layers.length,1);
});
test('follow a contact divergence without treating equal relative closes as identical reactions',async()=>{
 const p=await session();
 await p.ok('compare first and second supply touches over 4 bars');
 assert.match(await p.ok('where did they diverge'),/candle 1.*Same relative close position.*Range contact differs/s);
 assert.match(await p.ok('when did they match again'),/candle 4 of 4.*Same relative close position.*Same range contact/s);
 assert.match(await p.ok('previous matching close'),/candle 1 of 4/);
});
test('replace one event and window atomically, with anchored undo and redo',async()=>{
 const p=await session();await p.ok(pair);
 await p.ok('inspect comparison candle 2');
 assert.match(await p.ok('replace the second event with the first demand touch over 1 candle'),/A • supply visit 1.*B • demand touch 1/s);
 assert.equal((await p.ask('current comparison candle')).ok,false);
 assert.match(await p.ok('undo event comparison edit'),/Comparing 2.*B • supply visit 2/s);
 assert.match(await p.ok('current comparison candle'),/candle 2 of 2/);
 assert.match(await p.ok('redo event comparison change'),/B • demand touch 1/);
 await p.ok('undo event comparison change');
 await p.ok('swap the compared events');
 assert.equal((await p.ask('redo event comparison edit')).ok,false);
 assert.match(await p.ok('current comparison candle'),/candle 2 of 2/);
});
test('hypothetical and invalid edits leave the selected event intact',async()=>{
 const p=await session();await p.ok(pair);await p.ok('select first compared event');
 for(const q of ['what if we replaced the first event with the first supply break','change A event to the first supply break?']){
  assert.match(await p.ok(q),/Illustration only.*A • supply break 1/s);
 }
 assert.equal((await p.ask('replace the first event with the second supply visit')).ok,false);
 assert.equal((await p.ask('replace the first event with the first demand break')).ok,false);
 assert.match(await p.ok('what happened next'),/Close 10 to 16/);
 assert.equal((await p.ask('undo event comparison edit')).ok,false);
});
test('chart edits and expiry invalidate a queued comparison inspection',async()=>{
 for(const change of [p=>p.env.now=()=>121000,p=>p.bars.at(-2).low--,p=>p.add()]){
  const p=await session();await p.ok(pair);
  const plan=p.plan('first difference');change(p);
  assert.equal((await tasks.run(plan,p.env)).ok,false);
  assert.equal(p.layers.length,1);
 }
});
test('focus either observed candle or both windows and restore the original chart range',async()=>{
 const p=await session(),initial={from:2,to:18};
 let range={...initial};
 p.cx.chart={timeScale:()=>({getVisibleLogicalRange:()=>range,setVisibleLogicalRange:r=>{range=r;}})};
 await p.ok(pair);
 assert.equal((await p.ask('zoom in on this candle pair')).ok,false);
 await p.ok('where did they diverge');
 assert.match(await p.ok('focus on both paired candles?'),/Chart view unchanged/);
 assert.deepEqual(range,initial);
 assert.match(await p.ok('focus on first paired candle'),/Focused on A • comparison candle 1/);
 assert.match(await p.ok('zoom on both comparison windows'),/Focused on A and B/);
 await p.ok('restore my chart view');
 assert.deepEqual(range,initial);
 assert.equal(p.layers.length,1);
});
