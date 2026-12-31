import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {talk35} from './helpers/talk.mjs';
import {historyPage} from './helpers/setupHistory55.mjs';

const correction='Notify me when within 1% of supply high and 2 points of demand low, actually three points.';
async function call(t){
  const p=historyPage();
  const preview=await p.ask('mark and watch supply for breaks and demand for retests');
  assert.ok(preview.ok,preview.text);
  const token=tasks.zonePreviewToken(p.env);
  assert.ok(token);
  const a=await talk35(false,{
    speechChart:()=>p.state,zonePreview:()=>tasks.zonePreviewToken(p.env),
    ask:async q=>{
      const plan=tasks.planContext(q,p.env)||tasks.plan(q);
      return plan?(await tasks.run(plan,p.env)).text:'Unrecognized.';
    }
  });
  t.after(()=>a.live.dispose());
  const protectedPreview=()=>{
    assert.equal(p.layers.length,0);
    assert.equal(tasks.zonePreviewToken(p.env),token);
  };
  return {...a,p,protectedPreview};
}

for(const side of ['first','second'])test('distance correction after readback isolates the '+side+' threshold from drawing approval',async t=>{
  const a=await call(t);
  await a.voice(correction);
  assert.match(await a.voice('Read that back'),/supply high.*demand low/i);
  for(const answer of ['Approve drawing','Yes','Both']){
    await a.voice(answer);
    assert.deepEqual(a.asked,[]);
    a.protectedPreview();
  }
  await a.voice('The '+side+' one.');
  assert.deepEqual(a.asked,[side==='first'?'notify me when within three points of supply high and 2 points of demand low':
    'notify me when within 1% of supply high and three points of demand low']);
  assert.equal(a.p.layers.length,0);
});
test('a trailing drawing command cannot turn an ordinal into approval',async t=>{
  const a=await call(t);
  await a.voice(correction);
  await a.voice('Read that back');
  await a.voice('The first one and approve drawing');
  a.protectedPreview();
  assert.ok(!a.asked.some(q=>q.toLowerCase()==='approve drawing'));
});
test('a stale answer after a panel change cannot select an alert',async t=>{
  const a=await call(t);
  await a.voice(correction);
  await a.voice('Read that back');
  a.p.state.activeChart++;
  assert.match(await a.voice('The second one.'),/changed|expired/i);
  assert.deepEqual(a.asked,[]);
  assert.equal(a.p.layers.length,0);
});
test('duplicate alert numbers require an explicit slot correction before confirmation',async t=>{
  const a=await call(t);
  assert.match(await a.voice('Compare alerts too and two over two candles'),/twice/);
  await a.voice('Yes');
  await a.voice('First alert three');
  assert.deepEqual(a.asked,[]);
  await a.voice('Yes');
  assert.deepEqual(a.asked,['compare alerts 3 and 2 over 2 candles']);
  a.protectedPreview();
});
test('rejecting a homophone invalidates the first guess until a replacement is confirmed',async t=>{
  const a=await call(t);
  await a.voice('Explain setup alert fore');
  for(const reply of ['Approve drawing','No','Yes','I meant seven']){
    await a.voice(reply);
    assert.deepEqual(a.asked,[]);
    a.protectedPreview();
  }
  await a.voice('Yes');
  assert.deepEqual(a.asked,['explain setup alert 7']);
  a.protectedPreview();
});
test('missing alert number repair rejects combined commands and preserves the horizon',async t=>{
  const a=await call(t);
  await a.voice('Compare alerts 3 and [noise] over 4 candles');
  for(const reply of ['2 and approve drawing','two over seven candles','three','approve drawing']){
    await a.voice(reply);
    assert.deepEqual(a.asked,[]);
    a.protectedPreview();
  }
  await a.voice('Two');
  assert.deepEqual(a.asked,['compare alerts 3 and two over 4 candles']);
  a.protectedPreview();
});
