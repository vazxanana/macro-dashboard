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
test('explain changed history and detect a new shared calculation before editing',async t=>{
 const {ask,env}=await fixture(t);
 assert.ok(I.ownsComparison('which plots are redundant?',env));
 assert.match(await ask('what if we set them to period 9'),/History needed .*21 → 14.*1, 2 would share one formula/s);
 assert.match(await ask('which plots are redundant?'),/No shared plot formulas/);
 await ask('set them to period 9');
 assert.match(await ask('which plots are redundant?'),/1, 2 use the same calculation.*EMA 9.*orange, blue/);
});
test('preview and undo duplicate cleanup without shifting survivor colours',async t=>{
 const {ask}=await fixture(t);
 await ask('set them to period 9');
 assert.match(await ask('remove duplicate plots?'),/What-if only.*1 → 1, 3 → 2/);
 assert.match(await ask('preview removing duplicate plots keeping the last copy'),/2 → 1, 3 → 2/);
 await ask('remove duplicate plots keeping the last copy');
 assert.match(await ask('list plots'),/EMA 9 in blue.*SMA 14 of open in purple/s);
 await ask('undo');
 assert.match(await ask('show duplicate plots'),/1, 2 use the same calculation/);
});
test('change only extra copies and decline stale requests',async t=>{
 const {ask,chart}=await fixture(t);
 await ask('set them to period 9');
 assert.match(await ask('select duplicate plots'),/Selected plots 2\./);
 await ask('increase their periods by 3');
 assert.match(await ask('list plots'),/EMA 9.*EMA 12.*SMA 14/s);
 chart.activeChart=2;
 assert.match(await ask('remove duplicate plots'),/Return to the chart/);
});
test('new and retired input requirements use the entire indicator',async t=>{
 const {ask}=await fixture(t);
 assert.match(await ask('what if we make them vwma'),/New inputs • volume/);
 assert.match(await ask('what if we make them use open'),/Inputs no longer needed • close/);
 assert.match(await ask('list plots'),/EMA 9.*EMA 21.*SMA 14 of open/s);
});
