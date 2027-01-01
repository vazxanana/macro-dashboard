import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function saved(t,hits=[100,102,103,106,109],missing=[],adjust=()=>{}){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:111},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,
    volume:hits.includes(i)?500:300})).filter((_,i)=>!missing.includes(i));
  adjust(rows);
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator that marks price above the 20 ema and volume above 400');
  now+=600000;
  await ask('What changed since the indicator preview?');
  rows.length=0;
  return {ask,writes,expire:()=>{now+=120000;}};
}


test('spoken pair uses the saved window including quiet candles but excludes the next bar',async t=>{
  const {ask,writes}=await saved(t,undefined,[],rows=>{rows[101].high=223;rows[104].high=300;});
  const {text}=await ask('compare signal clusters one and two');
  assert.match(text,/More signals · Cluster 1.*Higher match rate · Cluster 2/s);
  assert.match(text,/Open 200 → close 203 · move 3 · low 199 to high 223 · width 24/);
  assert.match(text,/75% matched/);
  assert.doesNotMatch(text,/high 300/);
  assert.match((await ask('which moved more?')).text,/Larger absolute move · Cluster 1/);
  assert.match((await ask('which cluster was denser?')).text,/Higher match rate · Cluster 2/);
  assert.deepEqual(writes,[]);
});
test('a single candle has its own open to close movement; compare magnitudes without losing direction',async t=>{
  const {ask}=await saved(t,undefined,[],rows=>{rows[109].open=215;rows[109].high=216;});
  const {text}=await ask('compare first and last clusters');
  assert.match(text,/Larger absolute move · Cluster 3/);
  assert.match(text,/Open 215 → close 209 · move -6/);
  assert.match((await ask('which one had the wider range?')).text,/Wider high–low range · Cluster 3/);
});
test('comparing from the selected cluster preserves the navigation position',async t=>{
  const {ask}=await saved(t);
  await ask('cluster 2');
  assert.match((await ask('compare this cluster to the previous one')).text,/Cluster 2 of 3.*Cluster 1 of 3/s);
  assert.match((await ask('next cluster')).text,/Cluster 3 of 3/);
  assert.match((await ask('which cluster moved more')).text,/Choose two first/);
});
test('regrouping and invalid pair choices drop old comparisons',async t=>{
  const {ask}=await saved(t);
  assert.match((await ask('compare the last two clusters')).text,/More signals · tie/);
  assert.match((await ask('compare cluster 2 with cluster 2')).text,/Choose two different/);
  assert.match((await ask('which one moved more')).text,/Choose two first/);
  await ask('compare clusters 1 and 3');
  await ask('group signals with two quiet candles');
  assert.match((await ask('which cluster had more signals')).text,/Choose two first/);
  assert.match((await ask('compare clusters 1 and 2')).text,/Only one cluster/);
});
test('missing bars split cluster price spans, expiry stops comparisons',async t=>{
  const {ask,expire}=await saved(t,[100,102,103],[101]);
  await ask('group signals with ten quiet candles');
  assert.match((await ask('compare the last two clusters')).text,/Single match.*Open 200 → close 200.*Open 202 → close 203.*Gaps/s);
  expire();
  assert.match((await ask('which one moved more')).text,/expired/);
});
