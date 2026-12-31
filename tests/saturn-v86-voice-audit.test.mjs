import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function call(t,options={}){
  const a=await talk35(false,options);
  t.after(()=>a.live.dispose());
  return a;
}
for(const q of ['Prefer the studio voice?','Prefer faster replies?','Prioritize voice quality?']){
  test('a priority question only reads the current preference — '+q,async t=>{
    const a=await call(t);
    await a.voice(q);
    assert.match(await a.voice('Check my voice priority'),/balanced/i);
    assert.deepEqual(a.asked,[]);
  });
}
test('asking about saving a priority cannot make it carry to another call',async t=>{
  const a=await call(t);
  await a.voice('Prefer the studio voice');
  await a.voice('Remember my Talk settings?');
  a.live.end();await a.start();
  assert.match(await a.voice('Check my voice priority'),/balanced/i);
  assert.match(await a.voice('Check saved Talk settings'),/no talk settings/i);
  assert.deepEqual(a.asked,[]);
});
test('questions about restoring or forgetting do not change saved or current settings',async t=>{
  const a=await call(t);
  await a.voice('Prefer faster replies');
  await a.voice('Remember my Talk settings');
  await a.voice('Prefer the human voice');
  await a.voice('Restore my Talk settings?');
  assert.match(await a.voice('Check my voice priority'),/quality first/i);
  await a.voice('Forget my Talk settings?');
  assert.match(await a.voice('Check saved Talk settings'),/speed first/i);
  assert.deepEqual(a.asked,[]);
});
for(const stop of ['Stop prioritizing studio quality','Stop adapting voice startup']){
  test('explicit speed preference survives unrelated command — '+stop,async t=>{
    const a=await call(t);
    await a.voice('Adapt voice startup');
    await a.voice('Prefer faster replies');
    await a.voice(stop);
    assert.match(await a.voice('Check my voice priority'),/speed first/i);
    await a.voice('Stop prioritizing voice speed');
    assert.match(await a.voice('Check my voice priority'),/balanced/i);
  });
}
test('stopping speed priority restores the default startup policy before saving',async t=>{
  const a=await call(t);
  await a.voice('Adapt voice startup');
  await a.voice('Prefer faster replies');
  await a.voice('Stop prioritizing voice speed');
  await a.voice('Remember my Talk settings');
  const saved=await a.voice('Check saved Talk settings');
  assert.match(saved,/usual playback/i);
  assert.doesNotMatch(saved,/adaptive voice startup|speed first/i);
});
test('an unfinished priority transcription cannot change a different call',async t=>{
  const a=await call(t);
  a.speak();
  const pending=a.requests.at(-1);
  a.live.end();await a.start();
  pending.finish('Prefer faster replies');await a.flush();
  assert.match(await a.voice('Check my voice priority'),/balanced/i);
  assert.deepEqual(a.asked,[]);
});
test('interrupted settings request cannot overwrite a previously saved priority',async t=>{
  const a=await call(t);
  await a.voice('Prefer faster replies');
  await a.voice('Remember my Talk settings');
  await a.voice('Prefer the studio voice');
  a.scheduled.get(260)?.();a.speak();
  const pending=a.requests.at(-1);
  a.live.end();await a.start();
  pending.finish('Remember my Talk settings');await a.flush();
  assert.match(await a.voice('Check saved Talk settings'),/speed first/i);
  assert.deepEqual(a.asked,[]);
});
