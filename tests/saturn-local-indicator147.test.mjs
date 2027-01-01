import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function saved(t,join='and',count=7){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:110},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,
    volume:[103,104,106].includes(i)?300:500}));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator that marks '+['price below the 50 ema','price below the 20 ema','volume above 400'].join(' '+join+' '));
  now+=count*60000;
  await ask('What changed since the indicator preview?');
  rows.length=0;
  return {ask,writes,expire:()=>{now+=120000;}};
}
test('compare equal halves and walk exact failures without moving the separate combination cursor',async t=>{
  const {ask,writes}=await saved(t);
  await ask('first failure combination');
  const summary=await ask('compare early and recent failure patterns');
  assert.match(summary.text,/First 3 vs last 3.*Excluded 1 middle candle.*conditions 1, 2, 3 unmet. 0 → 2.*conditions 1, 2 unmet. 3 → 1/s);
  await ask('show less frequent failure patterns');
  assert.match((await ask('first early example')).text,/Candle 1 of 7/);
  assert.match((await ask('first recent example')).text,/Candle 6 of 7/);
  assert.match((await ask('next early example')).text,/Candle 2 of 7/);
  assert.match((await ask('next occurrence')).text,/Candle 2 of 7/);
  assert.deepEqual(writes,[]);
});
test('exclude successful OR matches, preserve the current pattern on invalid window edits',async t=>{
  const {ask,expire}=await saved(t,'or');
  assert.match((await ask('compare the first two and last two candles for missed signals')).text,/0 of 2 → 1 of 2.*Excluded 3 middle candles/s);
  assert.match((await ask('show new failure patterns')).text,/conditions 1, 2, 3 unmet. 0 → 1/);
  assert.equal((await ask('compare first 4 and last 4 candles for failure patterns')).ok,false);
  assert.equal((await ask('compare first 1 and last 3 candles for missed signals')).ok,false);
  assert.equal((await ask('first early example')).ok,false);
  assert.match((await ask('first recent example')).text,/Candle 7 of 7/);
  expire();
  assert.match((await ask('first pattern change')).text,/expired/);
});
test('do not infer a change from a single close',async t=>{
  const {ask}=await saved(t,'and',1);
  assert.match((await ask('how did missed signals change?')).text,/at least two evaluated/);
});
