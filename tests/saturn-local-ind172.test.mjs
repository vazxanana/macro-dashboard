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
  return {ask,chart,env,advance:n=>now+=n};
}
test('diagnose changes and return to the original preview without a new deadline',async t=>{
 const {ask,env,chart,advance}=await fixture(t);
 chart.activeChart=2;chart.market='xag';chart.frame='15m';
 assert.ok(I.ownsComparison('where is my indicator preview?',env));
 assert.match(await ask('where is my indicator preview?'),/panel 1.*xau.*panel 2.*xag.*Changed — market, interval, panel.*closed candles/s);
 assert.match(await ask('resume my indicator preview'),/Return to the original/);
 assert.match(await ask('make it red'),/chart changed/i);
 Object.assign(chart,{market:'xau',frame:'1h',activeChart:1});
 advance(60000);
 assert.match(await ask('resume my indicator preview'),/840 seconds.*Preview resumed/s);
 assert.match(await ask('list plots'),/EMA 9.*EMA 21.*SMA 14/s);
});
test('a question preserves the source and a direct copy begins an independent preview',async t=>{
 const {ask,chart}=await fixture(t);chart.activeChart=2;
 assert.match(await ask('copy my indicator preview to this chart?'),/fresh preview.*Nothing changed/s);
 assert.match(await ask('where is my indicator preview'),/Preview — panel 1/);
 assert.match(await ask('copy my indicator preview to this chart'),/Copied the formula to panel 2.*approve/s);
 assert.match(await ask('where is my indicator preview'),/Preview — panel 2.*chart matches/s);
 assert.match(await ask('undo'),/Dropped the preview/);
});
test('reject queued copies after a destination change',async t=>{
 const {env,chart,ask}=await fixture(t);
 chart.activeChart=2;
 const queue=I.turn('copy my indicator preview to this chart',env);
 chart.frame='4h';
 assert.equal((await queue.run()).ok,false);
 chart.ready=false;
 assert.match(await ask('check my indicator preview on this chart'),/Wait for a selected chart/);
});
test('explain replay changes and reject inconsistent local prices',async t=>{
 const {env,chart,ask}=await fixture(t);
 chart.activeChart=2;
 env.drawingChart=()=>({sec:()=>60,market:()=>chart.market,interval:()=>chart.frame,replay:()=>true,
  bars:()=>[{time:-200,open:10,close:11,high:9,low:8}]});
 assert.match(await ask('copy my indicator preview to this chart'),/replay mode.*inconsistent prices.*Nothing applied/s);
});
