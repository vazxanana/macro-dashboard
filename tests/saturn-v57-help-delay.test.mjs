import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function setup(t){
 const p=await talk35();
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold one hour with RSI'),/period/i);
 return p;
}

for(const [phrase,detail] of [
 ['What does the are ess eye stand for',/relative strength index/i],
 ['What does Emma stand for',/exponential moving average/i],
 ['What does the RSI stand for',/relative strength index/i],
 ['What does ay tee are stand for.',/average true range/i],
 ['What does the double u em ay stand for',/weighted moving average/i]
])test('complete study help does not wait for another phrase — '+phrase,async t=>{
 const p=await setup(t);
 const reply=await p.voice(phrase);
 assert.equal(p.scheduled.has(1300),false);
 assert.match(reply,detail);
 assert.match(reply,/period.*R S I/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('fourteen');
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14']);
});

for(const phrase of ['What does Emma stand for,','What does Emma stand for…','What does Emma stand for...','What does the mystery study stand for','What does Emma stand for and']){
 test('keep the continuation pause — '+phrase,async t=>{
  const p=await setup(t);
  assert.equal(await p.voice(phrase),'');
  assert.equal(p.scheduled.has(1300),true);
  assert.deepEqual(p.asked,[]);
 });
}
