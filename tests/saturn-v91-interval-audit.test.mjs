import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 let now=100000;
 const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h',layout:1,activeChart:1}),
  setup(w){w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 return {...p,advance:n=>{now+=n;}};
}
for(const [q,frame] of [['No, I meant five minutes','5m'],['Actually one hour','1h'],
 ['Sorry, four hours','4h'],['I said five minutes','5m'],['Actually five mins','5m']]){
 test('replace ambiguous interval with '+q,async t=>{
  const p=await session(t);
  assert.match(await p.voice('Show gold one m'),/monthly/i);
  assert.match(await p.voice(q),/Gold.*confirm/i);
  assert.deepEqual(p.asked,[]);
  await p.voice('confirm chart switch');
  assert.deepEqual(p.asked,['show xauusd '+frame]);
 });
}
for(const expire of [false,true])test('repeating the unit prompt preserves its count and deadline, expiry '+expire,async t=>{
 const p=await session(t);
 await p.voice('Show gold one m');
 p.advance(20000);
 assert.match(await p.voice('repeat chart target'),/monthly.*one minute/i);
 if(expire)p.advance(10000);
 await p.voice('minutes');
 assert.deepEqual(p.asked,[]);
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,expire?[]:['show xauusd 1m']);
});
test('repair an abbreviated interval after a spoken restart',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show gold one hour, sorry five mins'),/five minutes.*confirm/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,['show xauusd 5m']);
});
test('an ambiguous restart asks about the new interval only',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show gold one hour, no five m'),/monthly.*five minutes/i);
 await p.voice('minutes');
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,['show xauusd 5m']);
});
for(const tail of ['five minutes or one hour','one hour or four hours','five minutes and approve drawing','one hour then confirm chart switch']){
 test('block ambiguous request '+tail,async t=>{
  const p=await session(t);
  await p.voice('Show gold '+tail);
  await p.voice('confirm chart switch');
  assert.deepEqual(p.asked,[]);
 });
}
