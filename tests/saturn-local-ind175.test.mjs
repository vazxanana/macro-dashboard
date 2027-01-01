import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function fixture(t){
  let now=1000;
  const chart={market:'xau',frame:'1h',activeChart:1,ready:true},writes=[];
  const env={now:()=>now,chartState:()=>chart,desk:async a=>writes.push(a)};
  t.after(()=>assert.deepEqual(writes,[]));
  async function ask(q){
    const turn=I.turn(q,env);
    assert.ok(turn,q);
    return (await turn.run()).text;
  }
  await ask('make an indicator of ema 9 and ema 21');
  await ask('add plot for ema 21 of open');
  assert.match(await ask('make the ema plot green'),/Which plot should change/);
  return {ask,chart,env,advance:n=>now+=n};
}
test('narrow equal lengths by source, retaining the initial pending change',async t=>{
  const {ask,env}=await fixture(t);
  assert.equal(I.ownsComparison('the longer one',env),true);
  const less=await ask('the longer one');
  assert.match(less,/Several plots.*Plot 2.*Plot 3/s);
  assert.doesNotMatch(less,/Plot 1/);
  assert.match(await ask('the one using open?'),/Only plot 3 would be selected.*unchanged/s);
  assert.match(await ask('the one using open'),/Changed only/);
  assert.match(await ask('list plots'),/EMA 9 in orange.*EMA 21 in blue.*EMA 21 of open in green/s);
  await ask('undo');
  assert.doesNotMatch(await ask('list plots'),/in green/);
});
test('recover from an unmatched colour and restore the entire candidate list',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('the one with a period of twenty one'),/Several plots/);
  assert.match(await ask('the orange one'),/None of those plots/);
  assert.match(await ask('show all plot choices'),/Plot 1.*Plot 2.*Plot 3/s);
  assert.match(await ask('the shortest one'),/Changed only/);
  assert.match(await ask('list plots'),/EMA 9 in green/);
});
test('review and cancellation never approve the preview',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('what was I changing?'),/Pending change .*green/);
  assert.match(await ask('cancel that plot change?'),/would drop/);
  assert.match(await ask('cancel that plot change'),/Dropped/);
  assert.doesNotMatch(await ask('list plots'),/in green/);
});
test('the original clock and chart constrain all clarifications',async t=>{
  const p=await fixture(t);
  p.advance(119999);await p.ask('the longer one');
  p.advance(1);assert.match(await p.ask('the blue one'),/expired/);
  const q=await fixture(t);
  const turn=I.turn('the shorter one',q.env);
  q.chart.activeChart=2;
  assert.match((await turn.run()).text,/chart changed/);
});
