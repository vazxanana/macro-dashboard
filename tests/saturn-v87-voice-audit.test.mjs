import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function call(t){
  const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
  const a=await talk35(false,{chartState:()=>chart,speechChart:()=>chart});
  t.after(()=>a.live.dispose());
  return a;
}
for(const suffix of ['period one four','with a period of one four','length 1 4','period 15 50']){
  test('explicit period labels retain the split-number guard — '+suffix,async t=>{
    const a=await call(t);
    assert.match(await a.voice('Add RSI '+suffix),/unclear.*R S I/i);
    await a.voice('RSI');
    assert.match(await a.voice('digits one four'),/draft started.*rsi 14/i);
    assert.deepEqual(a.asked,[]);
    await a.voice('preview it');
    assert.deepEqual(a.asked,['preview chart setup: show gold 1h then add rsi 14']);
  });
}
for(const suffix of ['one four then remove all drawings','two one then clear drawings','for then approve drawing',
  'one four, actually remove all drawings','period 1 4 and delete all drawings','one four and approve drawing',
  '14.5','-14','1,4']){
  test('invalid or compound study period cannot reach the planner — '+suffix,async t=>{
    const a=await call(t);
    const reply=await a.voice('Add RSI '+suffix);
    assert.deepEqual(a.asked,[]);
    assert.match(reply,/no draft started/i);
  });
}
for(const answer of ['I meant ATR fourteen then delete all drawings','ATR and approve drawing','I meant ATR one four',
  'I meant ATR 14.5','I meant ATR minus fourteen','I meant ATR [noise] fourteen']){
  test('noisy name repair cannot apply a period or another action — '+answer,async t=>{
    const a=await call(t);
    await a.voice('Add average true rain twenty');
    const result=await a.voice(answer);
    assert.match(result,/no draft started|missed part/i);
    assert.deepEqual(a.asked,[]);
  });
}
test('one valid hundred connector still permits a confirmed repair',async t=>{
  const a=await call(t);
  await a.voice('Add average true rain one four');
  await a.voice('ATR');
  assert.match(await a.voice('one hundred and fifty'),/draft started.*atr 150/i);
  assert.deepEqual(a.asked,[]);
});
