import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function study(t,formula='sma 2',gap=false){
  const old=globalThis.MS_SCRIPT,writes=[];
  globalThis.MS_SCRIPT=MS;
  t.after(()=>{globalThis.MS_SCRIPT=old;assert.deepEqual(writes,[]);});
  const bars=[2,4,6,8,10,12,999].map((close,i)=>({open:close,high:close+1,low:close-1,close,
    time:1700000000+60*i+(gap&&i>=5?60:0),volume:1}));
  const state={market:'xau',frame:'1m',activeChart:1,ready:true};
  let now=bars.at(-1).time*1000;
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>bars})};
  const ask=async q=>{
    const turn=I.turn(q,env);
    assert.ok(turn,q);
    return (await turn.run()).text;
  };
  assert.match(await ask('make an indicator of '+formula),/Script/);
  return {ask,env,bars,state,advance:ms=>now+=ms};
}

test('calculate nested output and input series on the same selected candle',async t=>{
  const {ask,env}=await study(t);
  await ask('smooth plot 1 with sma 3');
  assert.equal(I.ownsComparison('trace plot one with actual values',env),true);
  assert.match(await ask('trace plot one with actual values'),/Stage 1 .*11\..*Stage 2 .*9\./s);
  assert.match(await ask('show stage 2 value'),/Stage 2 .*9\./);
  assert.match(await ask('why did that stage change?'),/7 → 9 .*Direct inputs .*9 → 11/s);
  assert.match(await ask('previous trace candle'),/Stage 1 .*9\..*Stage 2 .*7\./s);
  await ask('first stage');
  assert.match(await ask('what fed that stage?'),/Candle inputs .*close 10/);
  assert.match(await ask('stage values two candles ago'),/Stage 1 .*7\..*Stage 2 .*5\./s);
  assert.match(await ask('show stage changes'),/earlier complete calculation window/);
  assert.match(await ask('next calculation candle'),/Stage 2 .*7\./);
});
test('explain actual arithmetic from both operands and exclude the forming value',async t=>{
  const {ask}=await study(t,'close minus sma 2');
  await ask('trace plot 1');
  assert.match(await ask('show stage values'),/Stage 3 .*1\./);
  await ask('last stage');
  assert.match(await ask('show input values'),/12 − 11 = 1/);
  assert.match(await ask('stage values 5 bars ago'),/full calculation window/);
  assert.match(await ask('what fed that stage'),/12 − 11 = 1/);
});
test('reject stale samples until explicit refresh and preserve the trace deadline',async t=>{
  const {ask,bars,advance}=await study(t);
  await ask('trace plot one with values');
  Object.assign(bars.at(-2),{close:14,high:15});
  assert.match(await ask('previous trace candle'),/sample changed/);
  advance(60000);
  assert.match(await ask('refresh stage values'),/Stage 1/);
  advance(60000);
  assert.match(await ask('show stage values'),/expired/);
});
test('disclose irregular windows and reject consecutive deltas across gaps',async t=>{
  const {ask,state}=await study(t,'sma 2',true);
  assert.match(await ask('trace plot 1 with numbers'),/Gaps in recorded candles/);
  assert.match(await ask('show stage changes'),/time gap/);
  state.activeChart=2;
  assert.match(await ask('show stage values'),/Return to the chart/);
});
