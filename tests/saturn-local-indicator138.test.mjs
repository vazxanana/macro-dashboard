import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

const question='What indicator settings do I keep changing?';
async function fixture(plots='EMA 20 and SMA 50'){
  let now=10000,market='NAS100';
  const actions=[];
  const env={now:()=>now,chartState:()=>({market}),deskCan:()=>true,desk:async a=>{actions.push(a);return 'study';}};
  const ask=q=>I.turn(q,env).run();
  assert.ok((await ask('make an indicator of '+plots)).ok);
  return {ask,env,actions,expire:()=>now+=16*60000,switchMarket:()=>market='DAX'};
}
test('show the exact changes, return to an earlier value and offer an isolated comparison',async()=>{
  const {ask,actions}=await fixture();
  await ask('make plot 1 34');
  assert.match((await ask('make plot 1 20')).text,/setting changed twice/);
  const review=await ask(question);
  assert.match(review.text,/Plot 1 EMA length changed 2 times.*v1 20 → v2 34 → v3 20.*Back to the value in version 1/);
  assert.match(review.text,/compare versions 2 and 3/);
  assert.match((await ask('compare versions 2 and 3')).text,/Plot 1 .*34.*20/);
  assert.match((await ask('list indicator versions')).text,/Version 3 \(current\)/);
  assert.deepEqual(actions,[]);
});
test('display-only edits are skipped and a partial reversal is distinguished from a return',async()=>{
  const {ask}=await fixture();
  await ask('make plot 1 34');
  await ask('make plot 1 green');
  await ask('make plot 1 26');
  const review=await ask('review my indicator revisions');
  assert.match(review.text,/v1 20 → v2 34 → v4 26.*direction reversed/);
  assert.doesNotMatch(review.text,/Back to the value/);
});
test('undo excludes later versions and review preserves redo',async()=>{
  const {ask}=await fixture();
  await ask('make plot 1 24');
  await ask('make plot 1 28');
  await ask('undo');
  assert.match((await ask(question)).text,/No setting changed twice/);
  await ask('redo');
  assert.match((await ask('what should I compare next for this indicator?')).text,/one direction/);
});
test('swapping two equal-type plots starts a fresh comparison',async()=>{
  const {ask}=await fixture('EMA 20 and EMA 50');
  await ask('make plot 1 24');
  await ask('swap plot 1 and plot 2');
  await ask('make plot 2 30');
  assert.match((await ask(question)).text,/versions 3–4.*No setting changed twice/s);
});
test('read-only review does not consume an ambiguous plot edit',async()=>{
  const {ask,actions}=await fixture('EMA 20 and EMA 50');
  assert.match((await ask('change the EMA plot to 34')).text,/Which plot/);
  await ask(question);
  assert.equal((await ask('approve')).ok,false);
  await ask('plot 2');
  assert.match((await ask('list plots')).text,/EMA 20.*EMA 34/s);
  assert.deepEqual(actions,[]);
});
test('a changed market, expiry or superseding request invalidates queued guidance',async()=>{
  for(const cause of ['chart','expiry','turn']){
    const {env,switchMarket,expire,actions}=await fixture();
    const queued=I.turn(question,env);
    if(cause==='chart')switchMarket();
    if(cause==='expiry')expire();
    if(cause==='turn')I.turn('list plots',env);
    assert.equal((await queued.run()).ok,false);
    assert.deepEqual(actions,[]);
  }
});
test('suppress proactive hints while preserving a requested indicator review',async()=>{
 const {ask,env}=await fixture();
 env.previewHintsAllowed=()=>false;
 await ask('make plot 1 34');
 assert.doesNotMatch((await ask('make plot 1 20')).text,/setting changed twice/);
 assert.match((await ask(question)).text,/Plot 1 EMA length changed 2 times/);
});
