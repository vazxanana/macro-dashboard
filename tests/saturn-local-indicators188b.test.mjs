import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function versions(t){
 let now=1000;
 const chart={market:'xau',frame:'1h',activeChart:1,ready:true},writes=[];
 const env={now:()=>now,chartState:()=>chart,deskCan:()=>true,desk:async a=>writes.push(a)};
 t.after(()=>assert.deepEqual(writes,[]));
 const ask=async q=>{
  const turn=I.turn(q,env);assert.ok(turn,q);
  return (await turn.run()).text;
 };
 await ask('make an indicator of ema 9 and ema 21');
 await ask('change plot 1 to sma 34 then make plot 1 purple');
 await ask('set the source of plot 1 to open');
 assert.match(await ask('compare versions 3 and 1'),/Version 3.*Version 1/s);
 return {ask,env,chart,advance:ms=>now+=ms};
}
test('keep comparison order, selected preview and chart requirements distinct',async t=>{
 const {ask,env}=await versions(t);
 assert.equal(I.ownsComparison('Which version needs more history?',env),true);
 assert.match(await ask('which version is selected?'),/versions 3 and 1.*Selected preview · version 3/);
 assert.match(await ask('which version needs more history?'),/Version 3 needs 13 more complete candles/);
 assert.match(await ask('which inputs changed?'),/Added inputs · none.*Removed inputs · open/);
 assert.match(await ask('which plots are unchanged?'),/Plot 2 · EMA 21/);
 assert.doesNotMatch(await ask('show changed plots'),/Plot 2 ·/);
 assert.match(await ask('what changed in plot one?'),/SMA 34 of open \(purple\).*EMA 9 \(orange\).*Both formula and colour/s);
 assert.match(await ask('show intermediate versions'),/Version 2 · changed plot positions 1.*Version 3 · changed plot positions 1/s);
 assert.match(await ask('trace plot 1'),/Version 1 · EMA 9.*Version 2 · SMA 34.*Version 3 · SMA 34 of open/s);
});
for(const [setting,expected] of [
 ['period',/SMA 9 of open in purple/],
 ['method',/EMA 34 of open in purple/],
 ['source',/SMA 34 in purple/],
 ['colour',/SMA 34 of open in orange/]
])test('selectively restore '+setting+' without dropping the other edits',async t=>{
 const {ask}=await versions(t);
 const edit='restore only the '+setting+' of plot 1 from the earlier version';
 assert.match(await ask(edit),/Restored only.*Nothing applied/s);
 const list=await ask('list plots');
 assert.match(list,expected);
 assert.match(list,/2\. EMA 21/);
 await ask('undo');
 assert.match(await ask('list plots'),/1\. SMA 34 of open in purple/);
});
test('distinguish first mentioned from oldest and reject questions and absent positions',async t=>{
 const {ask}=await versions(t);
 assert.match(await ask('restore the length of plot 1 from the first version'),/already matches version 3/);
 assert.match(await ask('restore the colour of plot 1 from the older version?'),/directly/);
 assert.match(await ask('compare plot 9'),/absent/);
 assert.match(await ask('restore the period of plot 1 from the second version'),/Restored only the period from version 1/);
});
test('detect a round trip and distinguish style changes from formula changes',async t=>{
 const {ask}=await versions(t);
 await ask('set the source of plot 1 to close');
 await ask('make plot 1 green');
 await ask('compare versions 2 and 4');
 assert.match(await ask('trace plot 1'),/Back to the starting value/);
 await ask('compare versions 4 and 5');
 assert.match(await ask('compare plot 1'),/Only the displayed colour changed/);
 assert.match(await ask('which plots kept their formula?'),/Plot 1 ·/);
 assert.doesNotMatch(await ask('which plots are unchanged?'),/Plot 1 ·/);
});
test('questions do not extend the comparison deadline and a new chart blocks restoration',async t=>{
 const {ask,advance,chart}=await versions(t);
 advance(119999);await ask('which plots changed?');advance(1);
 assert.match(await ask('restore the source of plot 1 from the second version'),/expired/);
 await ask('compare versions 3 and 1');
 chart.frame='15m';
 assert.match(await ask('trace plot 1'),/chart changed/);
});
