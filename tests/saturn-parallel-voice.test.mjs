import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function call(t){
 const p=await talk35();
 t.after(()=>p.live.dispose());
 return p;
}

test('mixed letter sounds keep their own periods and require separate confirmation',async t=>{
 const p=await call(t);
 assert.match(await p.voice('Could you set up gold one hour with the ar es eye fourteen and the double you em eh fifty?'),/study 1.*14.*did you mean R S I/i);
 assert.match(await p.voice('RSI'),/study 2.*50.*did you mean W M A/i);
 assert.match(await p.voice('WMA'),/draft started.*rsi 14.*wma 50/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14 then add wma 50']);
});

for(const [phrase,name] of [['a tea are','ATR'],['haitch em a','HMA'],['the es em a','SMA'],['ee em a','EMA']]){
 test('prompt immediately for a complete sound-alike without assuming a period - '+phrase,async t=>{
  const p=await call(t);
  const reply=await p.voice('Set up gold one hour with RSI 14 and '+phrase+'.');
  assert.equal(p.scheduled.has(1300),false);
  assert.match(reply,new RegExp('study 2.*did you mean '+name.split('').join(' '),'i'));
  assert.match(await p.voice(name),/which period/i);
  assert.match(await p.voice('twenty'),/draft started/i);
  assert.deepEqual(p.asked,[]);
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add rsi 14 then add '+name.toLowerCase()+' 20']);
 });
}

test('literal letters and read-only questions skip the continuation delay while preserving the period slot',async t=>{
 const p=await call(t);
 assert.match(await p.voice('Set up gold one hour with E M A'),/period.*E M A/i);
 assert.match(await p.voice('Explain the haitch em a'),/hull moving average.*period.*E M A/i);
 assert.match(await p.voice('Compare double you em a and ay tea are'),/weighted moving average.*average true range.*period.*E M A/i);
 assert.equal(p.scheduled.has(1300),false);
 await p.voice('twenty');
 assert.deepEqual(p.asked,[]);
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20']);
});

for(const tail of ['a','an','the','ee em a,','a tea are...','unknown em a','E M A and']){
 test('keep listening after '+tail,async t=>{
  const p=await call(t);
  assert.equal(await p.voice('Set up gold one hour with '+tail),'');
  assert.equal(p.scheduled.has(1300),true);
  assert.deepEqual(p.asked,[]);
 });
}

test('a malformed period cannot turn a partial list into a draft',async t=>{
 const p=await call(t);
 assert.match(await p.voice('Set up gold one hour with EMA 20 and the ar es eye 501'),/nothing changed/i);
 assert.deepEqual(p.asked,[]);
});
