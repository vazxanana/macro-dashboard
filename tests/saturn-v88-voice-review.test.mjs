import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const seed='Set up gold one hour with EMA twenty and RSI fourteen';
const edit='change RSI period to twenty';
const confirm='confirm period change';
async function call(t,proposal=edit){
  const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
  let token=null;
  const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,zonePreview:()=>token});
  t.after(()=>p.live.dispose());
  assert.match(await p.voice(seed),/draft started/i);
  await p.voice(proposal);
  return {...p,chart,replacePreview(){token=Symbol();}};
}
for(const reply of ['no, cancel period change','cancel period change please','please cancel period change',
  'no confirm period change','cancel period change and confirm period change','do not confirm period change',
  'confirm period change and approve drawing','approve drawing','I meant twenty one then preview it',
  'change EMA period to thirty','add SMA 20','undo voice edit','change market to oil']){
  test('pending period proposal cannot survive a conflicting reply — '+reply,async t=>{
    const p=await call(t);
    await p.voice(reply);
    assert.match(await p.voice(confirm),/no period change/i);
    assert.match(await p.voice('read voice setup'),/ema 20.*rsi 14.*no changes/i);
    assert.deepEqual(p.asked,[]);
  });
}
for(const proposal of [edit,'change RSI period to ten or thirty','change RSI period to one four']){
  test('discard voice setup clears the full draft while awaiting '+proposal,async t=>{
    const p=await call(t,proposal);
    assert.match(await p.voice('discard voice setup'),/draft cleared/i);
    assert.match(await p.voice(confirm),/no period change/i);
    assert.match(await p.voice('read voice setup'),/start voice setup/i);
    assert.deepEqual(p.asked,[]);
  });
}
for(const kind of ['panel','preview']){
  test('changed '+kind+' during approval transcription rejects a stale edit',async t=>{
    const p=await call(t);
    p.scheduled.get(260)?.();p.speak();
    if(kind==='panel')p.chart.activeChart++;else p.replacePreview();
    p.requests.at(-1).finish(confirm);await p.flush();
    p.chart.activeChart=1;
    assert.match(await p.voice('read voice setup'),/ema 20.*rsi 14/i);
    assert.deepEqual(p.asked,[]);
  });
}
