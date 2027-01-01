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
 await ask('add plot for sma 9');
 return {ask,chart,env,advance:n=>now+=n};
}
test('select by method and carry a grouped edit through a second preview',async t=>{
 const {ask,env}=await fixture(t);
 const q='which plots use the same method as plot one?';
 assert.equal(I.ownsComparison(q,env),true);
 assert.match(await ask(q),/Selected plots 1, 2\./);
 assert.match(await ask('increase their periods by 2'),/EMA 11.*EMA 23/s);
 assert.match(await ask('make those plots purple'),/EMA 11 in purple.*EMA 23 in purple/s);
 await ask('undo');
 assert.doesNotMatch(await ask('list plots'),/in purple/);
});
test('invert, restore and refine by absolute plot number',async t=>{
 const {ask}=await fixture(t);
 assert.match(await ask('select plots with the same period as plot 1'),/Selected plots 1, 3\./);
 assert.match(await ask('select the other plots'),/Selected plots 2\./);
 assert.match(await ask('restore the matching plots'),/Selected plots 1, 3\./);
 assert.match(await ask('exclude plot 1'),/Selected plots 3\./);
 assert.match(await ask('include plot 2'),/Selected plots 2, 3\./);
 assert.match(await ask('switch those plots to open'),/EMA 21 of open.*SMA 9 of open/s);
});
test('hypothetical and invalid changes never replace the selected group',async t=>{
 const {ask}=await fixture(t);
 await ask('which plots share the same source as plot 1?');
 assert.match(await ask('lower their periods by 8'),/Plot 1.*unchanged/);
 assert.match(await ask('make them blue？'),/What-if only/);
 assert.match(await ask('exclude plot 2?'),/Would select 1, 3|Would select plots 1, 3/);
 assert.match(await ask('which plots are selected?'),/Selected plots 1, 2, 3\./);
 assert.doesNotMatch(await ask('list plots'),/in blue/);
});
test('selection stays on its original panel and deadline',async t=>{
 const {ask,chart,advance}=await fixture(t);
 assert.match(await ask('which plots are longer than plot 1?'),/Selected plots 2\./);
 advance(119999);
 await ask('make those plots purple');
 advance(1);
 assert.match(await ask('make those plots blue'),/expired/);
 await ask('which plots have the same colour as plot 2?');
 chart.activeChart=2;
 assert.match(await ask('make those plots orange'),/Return to the chart/);
});
