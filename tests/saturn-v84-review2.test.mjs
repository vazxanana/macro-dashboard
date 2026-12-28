import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function call(t){
  const chart={market:'xau',frame:'1h',layout:1,activeChart:1,ready:true};
  const a=await talk35(false,{speechChart:()=>chart});
  t.after(()=>a.live.dispose());
  return a;
}
const request='show symbol X A G U S D on one hour';
const confirm='confirm chart switch';
for(const tail of ['sorry four hours and approve drawing','no four hours then remove all drawings',
  'sorry four hours and confirm chart switch','actually four hours and approve drawing']){
  test('inline timeframe restart never sends a compound request — '+tail,async t=>{
    const a=await call(t);
    await a.voice('show gold one hour, '+tail);
    await a.voice(confirm);
    assert.deepEqual(a.asked,[]);
  });
}
for(const reply of ['confirm chart switch, no wait','confirm chart switch and approve drawing',
  'I meant four hours and confirm chart switch','I meant four hours [noise]']){
  test('cancel superseded market draft on mixed or incomplete reply — '+reply,async t=>{
    const a=await call(t);
    assert.match(await a.voice(request),/Silver.*one hour/i);
    await a.voice(reply);
    await a.voice(confirm);
    assert.deepEqual(a.asked,[]);
  });
}
for(const correction of ['actually four hours','no four hours','sorry four hours']){
  test('same timeframe correction works inline and as the next voice turn — '+correction,async t=>{
    for(const inline of [true,false]){
      const a=await call(t);
      if(!inline)assert.match(await a.voice(request),/Silver.*one hour/i);
      const result=await a.voice(inline?'show silver one hour, '+correction:correction);
      assert.match(result,/Silver.*four hours.*confirm/i,inline?'inline correction':'follow-up correction');
      assert.deepEqual(a.asked,[]);
      await a.voice(confirm);
      assert.deepEqual(a.asked,['show xagusd 4h']);
    }
  });
}
