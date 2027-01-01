import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function saved(t,hits=[100,102,103,106,109],missing=[],plot=false){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:111},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,
    volume:hits.includes(i)?500:300})).filter((_,i)=>!missing.includes(i));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask(plot?'make an indicator of SMA 20 and EMA 40':'make an indicator that marks price above the 20 ema and volume above 400');
  now+=600000;
  await ask('What changed since the indicator preview?');
  rows.length=0;
  return {ask,writes,expire:()=>{now+=120000;}};
}

test('spacing uses saved opens and reports every tied extreme in a small sample',async t=>{
  const {ask,writes}=await saved(t);
  assert.match((await ask('How far apart were the signals?')).text,/2.25 bars across 4 intervals.*1 to 3 bars/);
  assert.match((await ask('which signals were closest together')).text,/60 seconds apart.*Matches 2 and 3/s);
  assert.match((await ask('which signals were furthest apart')).text,/180 seconds apart.*Matches 3 and 4.*Matches 4 and 5/s);
  assert.deepEqual(writes,[]);
});
test('navigation keeps its position after a failed step and remembers the grouping threshold',async t=>{
  const {ask}=await saved(t);
  assert.match((await ask('show signal clusters')).text,/Cluster 1 of 3 · 3 of 4/);
  assert.match((await ask('which cluster had the most signals')).text,/sample · 1, 3, 4/);
  assert.match((await ask('previous cluster')).text,/Choose a cluster/);
  assert.match((await ask('next signal cluster')).text,/Cluster 2 of 3/);
  assert.match((await ask('group signals with zero quiet candles')).text,/Cluster 1 of 4/);
  assert.match((await ask('cluster 2')).text,/2 of 4 · 2 of 2/);
  assert.match((await ask('group signals with up to two quiet candles')).text,/Cluster 1 of 1 · 5 of 10/);
});
test('missing candles interrupt even permissive groups and exclude uncertain intervals',async t=>{
  const {ask}=await saved(t,[100,103,104],[101]);
  assert.match((await ask('group signals with up to ten quiet bars')).text,/Cluster 2 of 2 · 2 of 2/);
  assert.match((await ask('show signal spacing')).text,/Every verified interval was 1 bar.*Excluded 1/s);
});
test('isolated matches and ties remain explicit',async t=>{
  const {ask,expire}=await saved(t,[100,103]);
  assert.match((await ask('largest cluster')).text,/2 clusters tied/);
  expire();
  assert.match((await ask('next cluster')).text,/expired/);
});
for(const [hits,missing,plot,expected] of [
  [[],[],false,/No new matches/],[[100],[],false,/need two matches/],
  [[100,102],[101],false,/Every pair crosses a gap/],[[],[],true,/no signal rule/]
])test('spacing limit '+expected,async t=>{
  const {ask}=await saved(t,hits,missing,plot);
  assert.match((await ask('show signal gaps')).text,expected);
});
