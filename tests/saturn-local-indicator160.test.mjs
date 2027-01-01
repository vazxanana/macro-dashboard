import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');

async function study(t,formula='ema 9 and ema 21'){
  const state={market:'xau',frame:'1h',activeChart:1,ready:true},writes=[];
  const env={now:()=>1000,chartState:()=>state,desk:async action=>writes.push(action)};
  const ask=async q=>{
    const turn=I.turn(q,env);
    assert.ok(turn,q);
    return (await turn.run()).text;
  };
  t.after(()=>assert.deepEqual(writes,[]));
  assert.match(await ask('make an indicator of '+formula),/Script/);
  return {ask,state,env};
}

test('append and insert formulas in display order and restore the whole edit',async t=>{
  const {ask,env}=await study(t);
  assert.equal(I.ownsComparison('add plots for sma 50 and sma 100 in red',env),true);
  assert.match(await ask('add plots for sma 50 and sma 100 in red'),/3\. SMA 50 in red.*4\. SMA 100 in red/s);
  assert.match(await ask('insert a plot of ema 14 before plot 2'),/2\. EMA 14.*3\. EMA 21/s);
  assert.match(await ask('move the last plot after plot 1'),/2\. SMA 100 in red.*3\. EMA 14/s);
  await ask('undo');
  assert.match(await ask('list plots'),/5\. SMA 100 in red/);
  await ask('redo');
  assert.match(await ask('keep only plot 2'),/Kept only SMA 100/);
});

test('derived lines snapshot their input, even across source changes and removals',async t=>{
  const {ask}=await study(t,'rsi 14');
  assert.match(await ask('add a signal line for plot 1 using ema 5 in orange'),/2\. EMA 5 of RSI 14 in orange.*ta\.ema\(s1, 5\)/s);
  assert.match(await ask('set the source of plot 1 to hlc3'),/1\. RSI 14 of hlc3.*2\. EMA 5 of RSI 14 in orange/s);
  assert.match(await ask('use open for plot 2'),/one input/);
  await ask('remove plot 1');
  assert.match(await ask('smooth plot 1 with sma 3'),/SMA 3 of EMA 5 of RSI 14.*ta\.rsi\(close, 14\)/s);
});

test('copy with independent period and replace one formula while keeping explicit colour',async t=>{
  const {ask}=await study(t);
  assert.match(await ask('duplicate plot one with length 34 in purple'),/3\. EMA 34 in purple/);
  assert.match(await ask('replace plot 3 with formula sma 55'),/3\. SMA 55 in purple/);
  assert.match(await ask('use open as the source for plot 3'),/3\. SMA 55 of open in purple/);
  assert.match(await ask('list plots'),/1\. EMA 9 in orange\n2\. EMA 21 in blue\n3\. SMA 55 of open in purple/);
});

test('invalid requests, stale chart and unsupported scales leave the old preview intact',async t=>{
  const {ask,state}=await study(t);
  for(const q of ['add plot for rsi 14','copy plot 8','add plot for sma 50 and approve','add plot for ema 50?',
    'insert plot of ema 13 after plot 9','smooth plot 1 with sma 1','replace plot 2 with series ema 8 and ema 13',
    'set source of plot 1 to volume','add plot for ema 10 with a line at 80']){
    assert.match(await ask(q),/preview is unchanged/,q);
  }
  state.frame='15m';
  assert.match(await ask('copy plot 1'),/original chart/);
  state.frame='1h';
  assert.match(await ask('list plots'),/1\. EMA 9\n2\. EMA 21\nUse/);
});
