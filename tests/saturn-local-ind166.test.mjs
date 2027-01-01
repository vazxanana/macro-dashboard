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
 return {env,ask,chart,advance:ms=>now+=ms};
}
const broken='copy plot 1 then smooth it with ema 1 then make it purple';
test('see the provisional numbering and repair only the period, preserving the tail and undo boundary',async t=>{
 const {ask,env}=await fixture(t);
 assert.match(await ask(broken),/Step 2.*unchanged/);
 assert.match(await ask('why did that edit sequence fail?'),/Step 2 of 3.*1 valid before it, 1 still unchecked/s);
 assert.match(await ask('show plots before the error'),/3\. EMA 9/);
 assert.match(await ask('approve'),/unresolved/);
 assert.ok(I.ownsComparison('use period five',env));
 assert.match(await ask('use period five'),/EMA 5 of EMA 9 in purple/);
 await ask('undo');
 assert.doesNotMatch(await ask('list plots'),/3\./);
});
test('resolve a pronoun against the provisional list and discard later work explicitly',async t=>{
 const {ask}=await fixture(t);
 await ask('add plots for ema 13 and sma 50 then make it red');
 assert.match(await ask('i meant plot four'),/4\. SMA 50 in red/);
 await ask('undo');
 await ask(broken);
 assert.match(await ask('skip the failed step'),/refers back/);
 assert.match(await ask('preview the valid edits'),/3\. EMA 9/);
});
test('substitute a complete edit or skip a step with independent remaining targets',async t=>{
 const {ask}=await fixture(t);
 await ask(broken);
 assert.match(await ask('replace step one with make plot 1 orange'),/blocked step is 2/);
 assert.match(await ask('replace step two with smooth it with sma 4'),/SMA 4 of EMA 9 in purple/);
 await ask('undo');
 await ask('copy plot 1 then smooth it with ema 1 then make plot 2 blue');
 assert.match(await ask('skip step two'),/EMA 21 in blue/);
});
test('repair attempts cannot renew the original deadline, bypass the chart or apply the original draft',async t=>{
 const {ask,chart,advance}=await fixture(t);
 await ask(broken);
 advance(119999);
 await ask('use period 1');
 advance(1);
 assert.match(await ask('use period 7'),/expired/);
 await ask(broken);
 assert.match(await ask('discard the failed edits?'),/directly/);
 chart.frame='4h';
 assert.match(await ask('use period 5'),/chart changed/);
});
