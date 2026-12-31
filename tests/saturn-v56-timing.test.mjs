import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function setup(t){
 const f=await talk35();
 t.after(()=>f.live.dispose());
 assert.match(await f.voice('Set up gold one hour with RSI'),/which period/i);
 return f;
}
for(const [text,answer] of [
 ['Explain E M A',/exponential moving average/i],
 ['What is W M A.',/weighted moving average/i],
 ['What does RSI stand for',/relative strength index/i]
])test('Complete study help skips the 1300 ms continuation timer for '+text,async t=>{
 const f=await setup(t);
 const response=await f.voice(text);
 assert.equal(f.scheduled.has(1300),false);
 assert.match(response,answer);
 assert.match(response,/(which|what) period/i);
 assert.match(await f.voice('fourteen'),/draft started.*rsi 14/i);
 assert.deepEqual(f.asked,[]);
});
test('Spelled comparison resolves immediately and preserves both offered periods',async t=>{
 const f=await talk35();
 t.after(()=>f.live.dispose());
 await f.voice('Set up gold one hour with EMA fifteen or fifty and RSI 14');
 const response=await f.voice('Compare E M A and S M A');
 assert.equal(f.scheduled.has(1300),false);
 assert.match(response,/exponential moving average.*simple moving average.*15.*50/i);
 assert.match(await f.voice('The second period'),/draft started.*ema 50.*rsi 14/i);
 assert.deepEqual(f.asked,[]);
});
for(const text of ['Explain E M A,','Compare E M A and','Compare E M A and S M A then','Add E M A','What is a']){
 test('Keep the pause for '+text,async t=>{
  const f=await setup(t);
  assert.equal(await f.voice(text),'');
  assert.equal(f.scheduled.has(1300),true);
  assert.deepEqual(f.asked,[]);
 });
}
