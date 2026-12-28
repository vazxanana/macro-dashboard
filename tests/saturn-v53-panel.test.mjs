import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

for(const phase of ['before upload','during pause','awaiting transcript','unchanged']){
 test('Brief ATR answer keeps its original panel, '+phase,async t=>{
  const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:2};
  const a=await talk35(false,{frameSize:320,speechChart:()=>state});
  t.after(()=>a.live.dispose());
  await a.voice('enable early transcription');
  assert.match(await a.voice('set up gold one hour with EMA 20 and ATR'),/which period/i);
  a.scheduled.get(260)?.();a.spoken.length=0;a.requests.length=0;
  const quiet=n=>{for(let i=0;i<n;i++)a.feed(.001,33);};
  quiet(30);
  for(const x of [540,810,1090,970,720,810,690,520])a.feed(x/32768,x);
  if(phase==='before upload')state.activeChart=2;
  quiet(8);
  if(phase==='during pause')state.activeChart=2;
  quiet(15);
  if(phase==='before upload'){
   assert.equal(a.requests.length,0);return;
  }
  assert.equal(a.requests.length,1);
  assert.equal(a.requests[0].signal.aborted,phase==='during pause');
  if(phase==='awaiting transcript')state.activeChart=2;
  a.requests[0].finish('five');await a.flush();
  const response=a.spoken.join(' ');
  if(phase==='unchanged')assert.match(response,/draft started.*atr 5/i);
  else{
   assert.match(response,/changed/i);
   assert.doesNotMatch(response,/draft started|atr 5/i);
  }
  assert.deepEqual(a.asked,[]);
 });
}
