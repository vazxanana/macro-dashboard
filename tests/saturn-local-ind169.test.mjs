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
  await ask('add plot for sma 14 of open');
  await ask('which plots use the same method as plot one?');
  return {ask,chart,env,advance:n=>now+=n};
}
test('transfer just one field without touching the other settings',async t=>{
  const {ask,env}=await fixture(t);
  const q='copy the source from the last plot to those lines';
  assert.equal(I.ownsComparison(q,env),true);
  assert.match(await ask(q),/EMA 9 of open.*EMA 21 of open/s);
  assert.match(await ask('give them the same method as plot three'),/SMA 9 of open.*SMA 21 of open/s);
  assert.match(await ask('copy colour from plot 3 onto them'),/SMA 9 of open in purple.*SMA 21 of open in purple/s);
  await ask('undo');
  assert.doesNotMatch(await ask('list plots'),/in purple/);
});
test('settings transfer preserves individual colours and can be undone together',async t=>{
  const {ask}=await fixture(t);
  await ask('make them green');
  assert.match(await ask('copy average settings from plot 3 to selected plots'),/SMA 14 of open in green.*SMA 14 of open in green/s);
  await ask('undo');
  assert.match(await ask('list plots'),/EMA 9 in green.*EMA 21 in green.*SMA 14 of open/s);
});
test('period offsets use the starting value even when changing the reference itself',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('make their periods 3 longer than plot one'),/EMA 12.*EMA 12/s);
  assert.match(await ask('set their periods to 2 less than plot 3'),/already match/);
  assert.match(await ask('set their periods to 14 less than plot 3'),/unchanged/);
  assert.match(await ask('copy length from plot 3 to them'),/EMA 14.*EMA 14/s);
});
test('questions and bad references leave the current selection intact',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('what if we copy method from plot 3 to them'),/What-if only.*SMA 9.*SMA 21/s);
  assert.match(await ask('copy period from plot 4 to them'),/listed plot number/);
  assert.match(await ask('which plots are selected?'),/EMA 9.*EMA 21/s);
});
test('copies respect the selection deadline and panel',async t=>{
  const {ask,chart,advance}=await fixture(t);
  advance(119999);
  await ask('copy source from plot 3 to them');
  advance(1);
  assert.match(await ask('copy method from plot 3 to them'),/expired/);
  await ask('which plots share the same method as plot 1?');
  chart.activeChart=2;
  assert.match(await ask('copy colour from plot 3 to them'),/Return to the chart/);
});
