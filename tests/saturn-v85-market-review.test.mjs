import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const confirm='confirm chart switch';
async function target(t){
  const chart={market:'xau',frame:'1h',layout:1,activeChart:1,ready:true};
  const a=await talk35(false,{speechChart:()=>chart});
  t.after(()=>a.live.dispose());
  assert.match(await a.voice('Show symbol X A G U S D on fifteen minutes'),/Silver.*fifteen minutes/i);
  return a;
}
for(const bad of ['not gold, I meant oil','I said oil instead of gold','not silver, not gold',
  'I did not say gold','change market from gold to oil','replace gold with oil',
  'change market from silver to gold then approve drawing','replace silver with gold and confirm chart switch']){
  test('discard unclear or conflicting market correction — '+bad,async t=>{
    const a=await target(t);
    await a.voice(bad);
    await a.voice(confirm);
    assert.deepEqual(a.asked,[]);
  });
}
for(const bad of ['do not confirm chart switch','don’t confirm chart switch','no confirm chart switch',
  'confirm chart switch or cancel','confirm chart switch and approve drawing']){
  test('negative or compound speech cannot approve a repaired target — '+bad,async t=>{
    const a=await target(t);
    await a.voice('Gold not silver');
    await a.voice(bad);
    await a.voice(confirm);
    assert.deepEqual(a.asked,[]);
  });
}
for(const question of ['Confirm chart switch?','Can you confirm chart switch?','Confirm chart switch, please?']){
  test('question prompts another readback without switching — '+question,async t=>{
    const a=await target(t);
    await a.voice('Gold not silver');
    const answer=await a.voice(question);
    assert.deepEqual(a.asked,[]);
    assert.match(answer,/Gold.*fifteen minutes/i);
    await a.voice(confirm);
    assert.deepEqual(a.asked,['show xauusd 15m']);
  });
}
for(const repair of ['change the market from silver to gold','replace silver with gold','not silver, I meant gold']){
  test('verify the rejected symbol against the pending market, preserving the interval — '+repair,async t=>{
    const a=await target(t);
    assert.match(await a.voice(repair),/Gold.*fifteen minutes.*confirm/i);
    await a.voice('yes');
    assert.deepEqual(a.asked,[]);
    await a.voice(confirm);
    await a.voice(confirm);
    assert.deepEqual(a.asked,['show xauusd 15m']);
  });
}
