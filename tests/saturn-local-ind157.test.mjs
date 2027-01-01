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
  const draft=await ask('make an indicator for a squeeze when Bollinger bands 2 with 2 deviations are inside Keltner 2 with 0.5 ATR 2');
  assert.equal(draft.ok,true,draft.text);
  return {rows,state,writes,ask,advance:ms=>now+=ms};
}
test('read both edges across a release and rank the tightest inside width',async t=>{
  const {ask,writes}=await page(t);
  assert.match((await ask('review squeeze over seven candles')).text,/7 complete readings.*1 releases/s);
  assert.match((await ask('first squeeze release')).text,/Candle 3.*Previous.*Selected.*Upper.*Lower/s);
  assert.match((await ask('which edge failed?')).text,/outside/);
  assert.match((await ask('tightest squeeze')).text,/Candle 1.*width within the channel.*0 price units/s);
  assert.deepEqual(writes,[]);
});
test('gaps interrupt a transition, but do not discard individual readings',async t=>{
  const {ask,rows,advance}=await page(t);
  for(const b of rows.slice(6))b.time+=60;
  advance(60000);
  const answer=await ask('check the squeeze over 7 bars');
  assert.match(answer.text,/7 complete readings.*0 releases.*1 time gaps/s);
  assert.equal((await ask('first squeeze release')).ok,false);
  assert.match((await ask('first outside candle')).text,/No adjacent reading/);
});
test('preview both margins with zero reference and undo without writing',async t=>{
  const {ask,writes}=await page(t);
  assert.match((await ask('preview squeeze margins?')).text,/original is unchanged/);
  assert.match((await ask('preview squeeze margins')).text,/Plot 1 measures.*overlay=false.*hline\(0/s);
  await ask('undo');
  assert.equal((await ask('review squeeze over 7 candles')).ok,true);
  assert.deepEqual(writes,[]);
});
test('recheck the time limit, source and active chart before navigating',async t=>{
  const {ask,rows,state,advance}=await page(t);
  const review='review squeeze over 7 bars';
  await ask(review);rows[0].high++;
  assert.match((await ask('latest matching candle')).text,/sample changed/);
  await ask(review);advance(120000);
  assert.match((await ask('widest squeeze')).text,/two minutes/);
  await ask(review);state.activeChart=2;
  assert.match((await ask('first inside candle')).text,/Return to the chart/);
});
