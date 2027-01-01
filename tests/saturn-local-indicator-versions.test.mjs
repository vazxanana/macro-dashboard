import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');

async function fixture(){
  let now=1000;
  const actions=[];
  const env={now:()=>now,deskCan:()=>true,desk:async a=>{actions.push(a);return 'study';}};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator of EMA 20 and SMA 20');
  await ask('replace the second plot with HMA 55');
  return {ask,env,actions,expire:()=>{now+=16*60000;}};
}
test('version summaries and individual plot differences leave the selected draft intact',async()=>{
  const {ask,actions}=await fixture();
  assert.match((await ask('list indicator versions')).text,/Version 2 \(current\)/);
  assert.match((await ask('compare versions one and two')).text,/Plot 2 .*SMA.*20.*→.*HMA.*55/i);
  assert.match((await ask('show version 1')).text,/SMA/i);
  assert.match((await ask('list plots')).text,/HMA/i);
  assert.deepEqual(actions,[]);
});
test('undo, redo and direct restoration remain previews until explicit approval',async()=>{
  const {ask,actions}=await fixture();
  await ask('undo');
  assert.match((await ask('redo')).text,/HMA/i);
  await ask('restore version 1');
  assert.deepEqual(actions,[]);
  await ask('approve');
  assert.deepEqual(actions.map(a=>a.do),['script']);
  assert.match(actions[0].code,/ta\.sma/);
});
test('invalid changes preserve redo while a successful edit branches from the selected preview',async()=>{
  const {ask,actions}=await fixture();
  await ask('undo');
  assert.equal((await ask('restore version 9')).ok,false);
  assert.equal((await ask('redo?')).ok,false);
  assert.equal((await ask('redo')).ok,true);
  await ask('undo');
  await ask('make the first line red');
  assert.equal((await ask('redo')).ok,false);
  assert.doesNotMatch((await ask('list versions')).text,/HMA/i);
  assert.deepEqual(actions,[]);
});
test('queued changes and approvals do not transfer to a replacement, expired or released preview',async()=>{
  for(const reason of ['replacement','expired','released']){
    const {ask,env,actions,expire}=await fixture();
    const queued=['restore version 1','approve','cancel','make it red'].map(q=>I.turn(q,env));
    if(reason==='replacement')await ask('undo');
    if(reason==='expired')expire();
    if(reason==='released')I.release(env);
    for(const pending of queued)assert.equal((await pending.run()).ok,false);
    assert.deepEqual(actions,[]);
  }
});
