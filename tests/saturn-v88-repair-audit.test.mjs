import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
async function session(t){
  const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
  const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart});
  t.after(()=>p.live.dispose());
  await p.voice('Set up gold one hour with EMA twenty and RSI fourteen');
  assert.match(await p.voice('change RSI period to thirty'),/RSI 14 to 30/i);
  return p;
}
for(const phrase of ['cancel cancel period change','cancel, cancel period change','cancel period period change',
  'cancel period change change','please cancel the period change']){
  test('stuttered cancellation withdraws a completed readback — '+phrase,async t=>{
    const p=await session(t);
    assert.match(await p.voice(phrase),/cancelled.*unchanged/i);
    assert.match(await p.voice('confirm period change'),/no period change/i);
    assert.match(await p.voice('read voice setup'),/ema 20.*rsi 14.*no changes/i);
    assert.deepEqual(p.asked,[]);
  });
}
for(const phrase of ['I meant E M','I meant','twenty twenty five']){
  test('cancellation takes precedence during a repair — '+phrase,async t=>{
    const p=await session(t);
    await p.voice(phrase);
    assert.match(await p.voice('cancel period change'),/cancelled.*unchanged/i);
    assert.match(await p.voice('read voice setup'),/ema 20.*rsi 14.*no changes/i);
    assert.deepEqual(p.asked,[]);
  });
}
for(const phrase of ['I meant EMA one won','I meant EMA too two','I meant EMA one oh two','I meant EMA one one']){
  test('ambiguous period cannot carry to the replacement target — '+phrase,async t=>{
    const p=await session(t);
    assert.match(await p.voice(phrase),/which new period for EMA 20/i);
    assert.match(await p.voice('digits one one'),/EMA 20 to 11/i);
    assert.match(await p.voice('confirm period change'),/updated ema 11/i);
    await p.voice('preview it');
    assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 11 then add rsi 14']);
  });
}
for(const phrase of ['twenty one twenty one','I meant twenty one, twenty one']){
  test('a repeated multiword period requires a fresh value — '+phrase,async t=>{
    const p=await session(t);
    assert.match(await p.voice(phrase),/repeated number/i);
    assert.match(await p.voice('digits two one'),/RSI 14 to 21/i);
    assert.deepEqual(p.asked,[]);
  });
}
