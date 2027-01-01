import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function page(t){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1,ready:true};
  const rows=[100,100,100,100,100,100,106,100,94,100,106,1000].map((close,i)=>({
    time:start+i*60,open:close,high:close+1,low:close-1,close,volume:100
  }));
  let now=(start+11*60)*1000;
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator of SMA 2 and SMA 3');
  return {rows,state,writes,ask,advance:ms=>now+=ms};
}
test('review persistence at two horizons and trace an early failure',async t=>{
  const {ask,writes}=await page(t);
  await ask('compare plots one and two over six candles');
  assert.match((await ask('which crosses held for one candle?')).text,/2 held, 0 failed, 1 incomplete/);
  assert.match((await ask('first held cross')).text,/Cross 1 of 3.*up.*Close 1/s);
  assert.match((await ask('which crosses held for two candles?')).text,/0 held, 2 failed, 1 incomplete/);
  assert.match((await ask('why did that cross fail?')).text,/order reversed on following close 2.*Close 2/s);
  assert.match((await ask('next failed cross')).text,/Cross 2 of 3.*down/s);
  assert.equal((await ask('next failed cross')).ok,false);
  assert.match((await ask('trace that cross')).text,/Cross 2 of 3/);
  assert.match((await ask('last incomplete cross')).text,/Cross 3 of 3.*No more closed candles/s);
  assert.deepEqual(writes,[]);
});
test('direction filter, invalid horizon and reversal respect context',async t=>{
  const {ask}=await page(t);
  await ask('compare both plots');
  assert.match((await ask('how many upward crosses held for two closes?')).text,/2 checked.*1 failed, 1 incomplete/);
  assert.match((await ask('how many crosses held for 51 bars?')).text,/1 to 50/);
  assert.match((await ask('show cross hold review')).text,/Up crosses.*2 checked/s);
  await ask('reverse the plot comparison');
  assert.match((await ask('first failed cross')).text,/Choose a horizon/);
});
test('missing time and equal values stop the strict hold for different reasons',async t=>{
  const {rows,ask}=await page(t);
  for(const row of rows.slice(0,7))row.time-=60;
  await ask('compare both plots');
  await ask('which crosses held for one candle?');
  assert.match((await ask('first incomplete cross')).text,/Time gap/);
  for(const row of rows.slice(0,7))row.time+=60;
  Object.assign(rows[7],{open:94,high:94,low:94,close:94});
  await ask('compare both plots');
  await ask('which crosses held for one candle?');
  assert.match((await ask('first failed cross')).text,/lines tied/);
});
test('preview the delayed confirmation rule without applying it',async t=>{
  const {ask,writes,rows}=await page(t);
  await ask('compare both plots');
  await ask('which crosses held for two bars?');
  assert.match((await ask('preview a held cross signal')).text,/Choose/);
  assert.match((await ask('preview an up held cross signal?')).text,/original is unchanged/);
  assert.match((await ask('preview a down held cross signal')).text,/confirmation close.*ta\.crossunder.*barstate\.isconfirmed/s);
  await ask('undo');
  await ask('compare both plots');
  await ask('which up crosses held for one bar?');
  rows[5].high++;
  assert.match((await ask('preview a held cross signal')).text,/sample changed/);
  assert.deepEqual(writes,[]);
});
