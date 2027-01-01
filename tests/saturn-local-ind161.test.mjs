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
async function nested(t){
  const p=await study(t,'rsi 14');
  await p.ask('add a signal line for plot 1 using ema 5 in orange');
  await p.ask('smooth plot 2 with sma 3');
  return p;
}
test('trace dependencies in input order and explain independent windows',async t=>{
  const {ask,env}=await nested(t);
  assert.equal(I.ownsComparison('trace plot two',env),true);
  assert.match(await ask('trace plot two'),/Stage 1 .*RSI 14 .*15 complete.*Stage 2 .*EMA 5 .*uses 1 .*19 complete.*Stage 3 .*21 complete/s);
  assert.match(await ask('which stages depend on it?'),/feeds 2, 3/);
  assert.match(await ask('next stage'),/Stage 2 .*Inputs .*close/s);
  assert.match(await ask('last stage'),/Stage 3/);
  assert.match(await ask('what depends on that stage?'),/final output/);
});
test('change only the nested input and keep the selected calculation for a second edit',async t=>{
  const {ask}=await nested(t);
  await ask('break down plot 2');
  assert.match(await ask('use hlc3 for stage one'),/RSI 14 → RSI 14 of hlc3/);
  assert.match(await ask('set that stage period to 7'),/21 → 14 candles/);
  assert.match(await ask('set stage two type to wma'),/EMA 5 .*→ WMA 5 of RSI 7 of hlc3/);
  assert.match(await ask('list plots'),/1. RSI 14 in .*2. SMA 3 of WMA 5 of RSI 7 of hlc3 in orange/s);
  await ask('undo');
  assert.match(await ask('list plots'),/EMA 5 of RSI 7 of hlc3/);
});
test('keep ambiguous, incompatible, hypothetical and invalid stage changes out of the preview',async t=>{
  const {ask}=await nested(t);
  await ask('trace plot 2');
  assert.match(await ask('use open for stage 2'),/raw input/);
  assert.match(await ask('use volume for stage 1'),/original scales/);
  assert.match(await ask('set stage 1 type to 7'),/does not match/);
  assert.match(await ask('change stage 1 to 201'),/2 to 200/);
  assert.match(await ask('change stage 1 to 7?'),/Hypothetical only/);
  assert.match(await ask('explain stage 1'),/RSI 14/);
});
test('do not carry a reference to another chart or extend its lifetime through navigation',async t=>{
  const {ask,state,env}=await nested(t);
  await ask('trace plot 2');
  state.activeChart=2;
  assert.match(await ask('next stage'),/Return to the chart/);
  state.activeChart=1;
  env.now=()=>120000;
  assert.match(await ask('next stage'),/Stage 2/);
  env.now=()=>121000;
  assert.match(await ask('change that stage to 8'),/expired/);
});
