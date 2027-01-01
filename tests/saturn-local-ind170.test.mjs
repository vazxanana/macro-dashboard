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
test('assign a period per selected plot while preserving source, method and undo',async t=>{
  const {ask,env}=await fixture(t);
  assert.ok(I.ownsComparison('select all moving averages',env));
  assert.match(await ask('select all moving averages'),/Selected plots 1, 2, 3/);
  assert.match(await ask('show the period spacing'),/Uneven steps .*12, -7/);
  assert.match(await ask('set their periods to 8, 13 and 34'),/EMA 8.*EMA 13.*SMA 34 of open/s);
  await ask('undo');
  assert.match(await ask('list plots'),/EMA 9.*EMA 21.*SMA 14 of open/s);
});
test('space and inspect selected periods without silently rounding',async t=>{
  const {ask}=await fixture(t);
  await ask('select all moving averages');
  assert.match(await ask('space their periods evenly from 5 to 30'),/fractional periods/);
  assert.match(await ask('space their periods evenly from 5 to 25'),/EMA 5.*EMA 15.*SMA 25 of open/s);
  assert.match(await ask('are their periods evenly spaced?'),/Equal steps of 10/);
  assert.match(await ask('reverse their periods'),/EMA 25.*EMA 15.*SMA 5 of open/s);
  assert.match(await ask('sort their periods ascending'),/EMA 5.*EMA 15.*SMA 25 of open/s);
  assert.match(await ask('set their periods from 21 down by 4'),/EMA 21.*EMA 17.*SMA 13 of open/s);
});
test('preview and reject invalid geometric steps atomically',async t=>{
  const {ask}=await fixture(t);
  await ask('select all moving averages');
  assert.match(await ask('what if we set their periods from 8 doubling'),/What-if only.*EMA 8.*EMA 16.*SMA 32 of open/s);
  assert.match(await ask('set their periods from 9 halving'),/Plot 2.*unchanged/);
  assert.match(await ask('set their periods from 400 doubling'),/Plot 3.*unchanged/);
  assert.match(await ask('set their periods to 4 and 8'),/exactly 3/);
  assert.match(await ask('show the period gaps'),/9, 21, 14/);
  assert.match(await ask('set their periods from 40 halving'),/EMA 40.*EMA 20.*SMA 10 of open/s);
});
test('range filters apply only to selected periods and expire normally',async t=>{
  const {ask,advance}=await fixture(t);
  assert.match(await ask('select all moving averages between 9 and 14'),/Selected plots 1, 3/);
  assert.match(await ask('set their periods from 5 by 5'),/EMA 5.*SMA 10 of open/s);
  assert.match(await ask('select all emas'),/Selected plots 1, 2/);
  assert.match(await ask('show the period spacing'),/5, 21/);
  advance(120000);
  assert.match(await ask('reverse their periods'),/expired/);
});
