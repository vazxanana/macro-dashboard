import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');

async function fixture(study='EMA 20 and SMA 20'){
  const actions=[];
  let time=1000;
  const env={now:()=>time,deskCan:()=>true,desk:async a=>{actions.push(a);return 'study';}};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator of '+study);
  return {env,actions,ask,expire:()=>{time+=16*60000;}};
}
test('spoken replacement checks the original setting and remains undoable',async()=>{
  const {ask,actions}=await fixture();
  const changed=await ask('Sorry, I meant EMA thirty-four, not EMA twenty.');
  assert.equal(changed.ok,true);
  assert.match((await ask('list plots')).text,/EMA 34[\s\S]*SMA 20/);
  await ask('undo');
  assert.match((await ask('list plots')).text,/EMA 20/);
  assert.deepEqual(actions,[]);
});
test('reverse contrast and named periods preserve the other plot',async()=>{
  const {ask,actions}=await fixture();
  assert.equal((await ask('Not SMA period twenty, I meant fifty')).ok,true);
  assert.match((await ask('list plots')).text,/EMA 20[\s\S]*SMA 50/);
  assert.deepEqual(actions,[]);
});
test('ambiguity, mismatches, mixed approval and invalid periods never revise a plot',async()=>{
  const {ask,actions}=await fixture();
  for(const q of ['I meant 50 not 20','I meant EMA 50 not EMA 21','I meant SMA 50 not EMA 20',
    'I meant EMA 1 not 20','I meant EMA 34 not 20 and approve','I meant EMA 2.5 not 20']){
    assert.equal((await ask(q)).ok,false,q);
  }
  assert.match((await ask('list plots')).text,/EMA 20[\s\S]*SMA 20/);
  assert.deepEqual(actions,[]);
});
test('a queued correction cannot target a different, expired or released preview',async()=>{
  for(const mode of ['replace','expire','release']){
    const {env,ask,actions,expire}=await fixture();
    const job=I.turn('I meant EMA 34 not 20',env);
    if(mode==='replace')await ask('replace the second plot with HMA 55');
    if(mode==='expire')expire();
    if(mode==='release')I.release(env);
    assert.equal((await job.run()).ok,false);
    assert.deepEqual(actions,[]);
  }
});
