'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const baseline=require('../assets/astraea-baseline.js');
const ST=require('../assets/cp-strategy.js');
const runtime='aaaaaaaa00', time=1600000000;
function make(options={}, offset=0){
  const bars=Array.from({length:220},(_,i)=>{const c=100+Math.sin(i/4)*4;return {time:time+i*900,open:c,high:c+1+(i===5?offset:0),low:c-1,close:c,volume:22};});
  const run=ST.run(bars,ST.cleanSpec(options));
  return Object.assign(run,{bars,frame:'15m',companionRun:{engine:'native',feed:'chart',market:'xau'},source:'private source data'});
}
const snap=(r,v=runtime)=>baseline.snapshot(r,v,webcrypto.subtle);
test('native research baseline contains only bounded summary, settings and a candle digest',async()=>{
  const a=await snap(make());
  const json=JSON.stringify(a);
  assert.deepEqual(baseline.parse(json),a);
  assert.equal(a.count,220);assert.equal(a.gaps,0);assert.ok(a.cut>a.first);
  assert.doesNotMatch(json,/private source data|"bars"|"equity"|"trades"/);
  assert.equal(baseline.parse(json.replace(a.candles,'corrupt')),null);
  const sparse=make();sparse.stats.n=0;assert.equal((await snap(sparse)).all.total,null);
});
test('only identical inputs, runtime, financial assumptions and reserved split allow a descriptive delta',async()=>{
  const a=await snap(make());
  const b=await snap(make({p:{fast:6,slow:30},stopK:1}));
  assert.deepEqual(baseline.compare(a,b).reasons,[]);
  assert.deepEqual(baseline.compare(a,b).changed,['ATR stop','Rule parameters']);
  assert.ok(baseline.compare(a,await snap(make({},0.05))).reasons.includes('Exact candle inputs differ'));
  assert.ok(baseline.compare(a,await snap(make({riskPct:.25}))).reasons.includes('Risk per trade differs'));
  assert.ok(baseline.compare(a,await snap(make({oos:20}))).reasons.includes('Reserved split time differs'));
  assert.ok(baseline.compare(a,await snap(make(),'bbbbbbbb00')).reasons.includes('Built-in simulator version changed'));
  const noVolume=make();delete noVolume.bars[5].volume;
  assert.ok(baseline.compare(a,await snap(noVolume)).reasons.includes('Exact candle inputs differ'));
});
test('embedded source runs, quote replays, malformed candle windows and unstamped runtimes cannot be pinned',async()=>{
  const imported=make();imported.companionRun.feed='quotes';
  const pine=make();pine.companionRun.engine='pine';
  const malformed=make();malformed.bars[6].time=malformed.bars[5].time;
  await assert.rejects(snap(imported),/built-in strategy/);
  await assert.rejects(snap(pine),/built-in strategy/);
  await assert.rejects(snap(malformed),/coverage/);
  await assert.rejects(snap(make(),null),/built-in strategy/);
});
