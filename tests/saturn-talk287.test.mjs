import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

for(const [first,next,expected] of [
 ['Can you explain to meâ€¦','why this matters?','Can you explain to me why this matters?'],
 ['How do I','read this chart?','How do I read this chart?'],
 ['Can you tell me why?','why gold moved?','Can you tell me why gold moved?'],
 ['Hey Saturn, could you please','explain the last move?','Hey Saturn, could you please explain the last move?'],
 ['I want to know why','I want to know why it failed','I want to know why it failed'],
 ['Do you think we should','wait for a close?','Do you think we should wait for a close?'],
 ['Could ya help me understand','why it did not work?','Could ya help me understand why it did not work?']
])test('a pause after '+first+' preserves one question',async()=>{
 const p=await talk35();
 try{
  await p.voice(first);
  assert.deepEqual(p.asked,[]);
  const stale=p.scheduled.get(2300);
  assert.ok(stale);
  await p.voice(next);
  stale();
  assert.deepEqual(p.asked,[expected]);
 }finally{p.live.dispose();}
});
test('expired opening never carries into the next question',async()=>{
 const p=await talk35();
 try{
  await p.voice('How do I');
  p.scheduled.get(2300)();
  await p.voice('Why is gold moving?');
  assert.deepEqual(p.asked,['Why is gold moving?']);
 }finally{p.live.dispose();}
});
for(const question of ['Can you hear me?','Why is gold moving?','Can you explain this?','How do I measure it?','What about gold?'])
 test('complete question goes through immediately '+question,async()=>{
  const p=await talk35();
  try{await p.voice(question);assert.deepEqual(p.asked,[question]);}finally{p.live.dispose();}
 });
for(const change of ['cancel that','actually, forget it','sorry, start over'])test(change+' drops only the unfinished question',async()=>{
 const p=await talk35();
 try{
  await p.voice('How do I');
  const stale=p.scheduled.get(2300);
  await p.voice(change);
  stale();
  await p.voice('Why is gold moving?');
  assert.deepEqual(p.asked,['Why is gold moving?']);
 }finally{p.live.dispose();}
});
test('a corrected question replaces the abandoned opening',async()=>{
 const p=await talk35();
 try{
  await p.voice('Can you explain to me');
  await p.voice('No, I mean why is gold moving?');
  assert.deepEqual(p.asked,['No, I mean why is gold moving?']);
 }finally{p.live.dispose();}
});
test('a short follow-up can stand alone if no extra detail follows',async()=>{
 const p=await talk35();
 try{
  await p.voice('Can you tell me why?');
  p.scheduled.get(2300)();
  await p.flush();
  assert.deepEqual(p.asked,['Can you tell me why?']);
 }finally{p.live.dispose();}
});
