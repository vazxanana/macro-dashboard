import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function study(t,formula='ema 9 and ema 21'){
 const chart={market:'xau',frame:'1h',activeChart:1,ready:true},writes=[];
 const env={now:()=>1000,chartState:()=>chart,desk:async a=>writes.push(a)};
 t.after(()=>assert.deepEqual(writes,[]));
 const ask=async q=>{
  const turn=I.turn(q,env);
  assert.ok(turn,q);
  return (await turn.run()).text;
 };
 assert.match(await ask('make an indicator of '+formula),/Script/);
 return {ask,chart,env};
}
test('track a copy through source, position and colour with one undo',async t=>{
 const {ask,env}=await study(t);
 const q='duplicate plot one with length 34, set the source of the copy to open, then move it before plot 1 and make the copy purple';
 assert.equal(I.ownsComparison(q,env),true);
 assert.match(await ask(q),/1\. EMA 34 of open in purple\n2\. EMA 9\n3\. EMA 21.*Preview 2 of 2/s);
 await ask('undo');
 assert.match(await ask('list plots'),/1\. EMA 9\n2\. EMA 21\nUse/);
 await ask('redo');
 assert.match(await ask('list plots'),/1\. EMA 34 of open in purple/);
});
test('combine a signal with smoothing and a final explanation',async t=>{
 const {ask}=await study(t,'rsi 14');
 assert.match(await ask('add a signal line for plot 1 using ema 5 in orange then smooth it with sma 3 and explain how it works'),
   /2\. SMA 3 of EMA 5 of RSI 14 in orange.*Inputs.*complete candle/s);
});
test('renumber after insertion, keep only a selected result and edit its length',async t=>{
 const {ask}=await study(t);
 assert.match(await ask('insert plot of sma 40 before plot 2 then keep only it and change it to 55'),/1\. SMA 55\nOne preview/);
});
test('no partial changes after invalid, ambiguous or mixed approval commands',async t=>{
 const {ask,chart}=await study(t);
 for(const q of ['copy plot 2 then smooth it with ema 1','add plots for ema 13 and sma 50 then make it red',
   'move plot 1 after plot 2 then set the source of plot 8 to close','copy plot 1 then approve',
   'copy plot 1 then remove plot 2?', 'copy plot 1 then swap plot 1 and plot 2 then make it blue']){
  assert.match(await ask(q),/preview is unchanged/,q);
 }
 chart.frame='4h';
 assert.match(await ask('copy plot 2 then make it purple'),/original chart/);
 chart.frame='1h';
 assert.match(await ask('list plots'),/1\. EMA 9\n2\. EMA 21\nUse/);
});
