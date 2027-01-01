import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function fixture(t,widths,gap){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1,ready:true};
  const rows=[1,1,1,1,...widths,1].map((_,i)=>({
    time:start+60*i+(i-4>=gap?60:0),open:100,high:101,low:99,close:100,volume:100
  }));
  let now=rows.at(-1).time*1000;
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  const draft=await ask('make an indicator for a squeeze when Bollinger bands 2 with 2 deviations are inside Keltner 2 with 0.5 ATR 2');
  assert.equal(draft.ok,true,draft.text);
  globalThis.MS_SCRIPT={run:()=>({plots:[w=>100+w/2,()=>102,w=>100-w/2,()=>98].map(f=>({v:[1,1,1,1,...widths].map(f)}))})};
  const review=await ask('review squeeze over '+widths.length+' bars');
  assert.equal(review.ok,true,review.text);
  t.after(()=>assert.deepEqual(writes,[]));
  return {ask,env,advance:ms=>now+=ms};
}
test('rank complete runs separately, compare lengths and inspect adjacent release',async t=>{
  const {ask,env}=await fixture(t,[2,2,2,6,3,1,5,2]);
  assert.equal(I.ownsComparison('list squeeze runs',env),true);
  assert.match((await ask('list squeeze runs')).text,/3 squeeze runs, 1 with confirmed/);
  assert.match((await ask('longest squeeze run')).text,/Run 1 .*3 observed candles.*Start unknown/s);
  assert.match((await ask('next squeeze run')).text,/Run 2 .*3 to 1, minimum 1/s);
  assert.match((await ask('compare squeeze runs 1 and 2')).text,/1 fewer observed candle.*unknown/s);
  assert.match((await ask('entry of that run')).text,/Candle 5 .*squeeze entry/);
  assert.match((await ask('show the release of that run')).text,/Candle 7 .*squeeze release/);
  assert.match((await ask('previous squeeze run')).text,/Run 1 /);
  assert.match((await ask('longest complete squeeze run')).text,/Run 2 /);
});
test('time gaps and missing widths split runs even when all readable candles are inside',async t=>{
  const {ask,advance}=await fixture(t,[2,2,1,1,NaN,2],2);
  assert.match((await ask('list squeeze runs')).text,/3 squeeze runs, 0 with confirmed/);
  assert.match((await ask('longest squeeze run')).text,/Run 1 .*Earliest tie/s);
  assert.equal((await ask('release of that run')).ok,false);
  assert.match((await ask('tightest candle of that run')).text,/Candle 1 /);
  assert.match((await ask('squeeze run 3')).text,/Run 3 .*1 observed candle/);
  advance(120000);
  assert.match((await ask('shortest squeeze run')).text,/two minutes/);
});
test('no runs when every candle is outside',async t=>{
  const {ask}=await fixture(t,[5,6,7,8]);
  assert.match((await ask('list squeeze runs')).text,/No inside candles/);
});
