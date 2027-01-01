import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function fixture(t){
  const state={market:'xau',frame:'1h',activeChart:1,ready:true},writes=[];
  let now=1000;
  const env={now:()=>now,chartState:()=>state,desk:async task=>writes.push(task)};
  t.after(()=>assert.deepEqual(writes,[]));
  async function ask(q){
    const task=I.turn(q,env);
    assert.ok(task,q);
    return (await task.run()).text;
  }
  await ask('make an indicator of ema 9 and ema 21');
  await ask('add plot for sma 9');
  await ask('add plot for ema 50');
  return {ask,env,state,advance:n=>now+=n};
}
test('absolute ranges and exceptions support noncontiguous edits in chart order',async t=>{
  const {ask,env}=await fixture(t);
  const q='select plots one through last except plots two and four';
  assert.equal(I.ownsComparison(q,env),true);
  assert.match(await ask(q),/Selected plots 1, 3\./);
  assert.match(await ask('make those plots red'),/EMA 9 in red.*SMA 9 in red/s);
  assert.match(await ask('list plots'),/EMA 9 in red.*EMA 21 in blue.*SMA 9 in red.*EMA 50 in green/s);
});
test('merge overlapping ranges without double edits and preserve absolute order',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('select plots 4, 1-2 and 2'),/Selected plots 1, 2, 4\./);
  assert.match(await ask('exclude plots 1 and 4'),/Selected plots 2\./);
  assert.match(await ask('include plots 3 through 4'),/Selected plots 2, 3, 4\./);
  assert.match(await ask('keep only plots 2 and 4'),/Selected plots 2, 4\./);
  assert.match(await ask('restore the matching plots'),/Selected plots 1, 2, 4\./);
});
test('selected ordinals differ from absolute plot numbers and ties require clarification',async t=>{
  const {ask}=await fixture(t);
  await ask('select all plots');
  assert.match(await ask('exclude the shortest selected plot'),/Plots 1, 3 share period 9/);
  assert.match(await ask('exclude the first selected plot'),/Selected plots 2, 3, 4\./);
  assert.match(await ask('exclude the second selected plot'),/Selected plots 2, 4\./);
  assert.match(await ask('keep only the longest selected plot'),/Selected plots 4\./);
  assert.match(await ask('undo selection change'),/Selected plots 2, 4\./);
  assert.match(await ask('restore the previous selection'),/Selected plots 2, 3, 4\./);
});
test('move, extend and substitute selected targets without reordering any plot',async t=>{
  const {ask}=await fixture(t);
  assert.match(await ask('select the first two plots'),/Selected plots 1, 2\./);
  assert.match(await ask('shift the selection right by one'),/Selected plots 2, 3\./);
  assert.match(await ask('include the next plot'),/Selected plots 2, 3, 4\./);
  assert.match(await ask('include the next plot'),/outside plots/);
  assert.match(await ask('swap plot 3 with plot 1 in the selection'),/Selected plots 1, 2, 4\./);
  assert.match(await ask('swap plot 2 with plot 4 in the selection'),/unselected plot/);
  assert.match(await ask('which plots are selected?'),/Selected plots 1, 2, 4\./);
});
test('malformed ranges and hypothetical filters preserve the previous selection',async t=>{
  const {ask}=await fixture(t);
  await ask('select the last two plots');
  for(const q of ['select plots 3 to 1','select plots 1 through 8','select plots 1 through 3 except plot 4','select plots 0 and 2']){
    assert.match(await ask(q),/ascending ranges/);
  }
  assert.match(await ask('what if we select plots 1 through 2'),/Would select plots 1, 2/);
  assert.match(await ask('exclude the last selected plot?'),/Would select plots 3\./);
  assert.match(await ask('compare selected plot values'),/No readings available/);
  assert.match(await ask('which plots are selected?'),/Selected plots 3, 4\./);
});
test('selection operations retain the initial deadline and check panel identity at execution',async t=>{
  const {ask,env,state,advance}=await fixture(t);
  await ask('select plots 1 and 3');
  advance(119999);
  await ask('shift selection right by 1');
  advance(1);
  assert.match(await ask('undo selection change'),/expired/);
  await ask('select plots 1 through 3');
  const queued=I.turn('include the next plot',env);
  state.activeChart=2;
  assert.match((await queued.run()).text,/Return to the chart/);
});
