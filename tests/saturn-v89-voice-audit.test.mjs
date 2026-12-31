import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const indicators='Compare RSI and ATR',zones='Compare supply and demand';
async function call(t,question){
  const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
  const a=await talk35(false,{speechChart:()=>chart});
  t.after(()=>a.live.dispose());
  assert.match(await a.voice(question),/relative strength|supply zone/i);
  return a;
}
for(const q of [indicators,zones]){
  for(const prompt of [false,true])test('cancel explanation stays local and clears recall after '+q+' with clarification '+prompt,async t=>{
    const a=await call(t,q);
    if(prompt)assert.match(await a.voice('Quick version'),/which (?:one|term)/i);
    assert.match(await a.voice('Cancel explanation'),/closed|cancelled|dropped/i);
    assert.deepEqual(a.asked,[]);
    assert.doesNotMatch(await a.voice('Where were we?'),/average true range|relative strength|supply zone|demand zone/i);
  });
  test('unrelated conversation breaks recall of '+q,async t=>{
    const a=await call(t,q);
    await a.voice('The first one');
    await a.voice('Tell me about weather');
    assert.doesNotMatch(await a.voice('Quick example'),/R S I|A T R|supply|demand|sharp rise/i);
    assert.ok(a.asked.includes('Tell me about weather'));
  });
}
for(const [start,next,answer,last] of [
  [indicators,zones,/supply.*demand/i,/demand zone/i],
  [zones,indicators,/relative strength.*average true range/i,/average true range/i],
  [indicators,'Compare EMA and SMA',/exponential.*simple/i,/simple moving average/i]
]){
  test('a fresh comparison supersedes the pending choice for '+start+' with '+next,async t=>{
    const a=await call(t,start);
    assert.match(await a.voice('Quick version'),/which (?:one|term)/i);
    assert.match(await a.voice(next),answer);
    assert.match(await a.voice('Where were we?'),last);
    assert.deepEqual(a.asked,[]);
  });
}
test('a command suffix cannot disguise an action as a new comparison',async t=>{
  const a=await call(t,indicators);
  await a.voice('Quick version');
  await a.voice('Compare supply and demand then delete all drawings');
  assert.deepEqual(a.asked,[]);
});
