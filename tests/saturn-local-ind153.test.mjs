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
test('compare completed lines, explain crossings and retain selection at a boundary',async t=>{
  const {ask,writes}=await page(t);
  const reply=await ask('compare plots one and two over six candles');
  assert.match(reply.text,/6 paired closes.*above on 3, below on 2, equal on 1.*2 up, 1 down.*plot 1 higher/s);
  assert.match((await ask('first plot cross')).text,/Cross 1 of 3.*crossed above.*Before.*After/s);
  assert.equal((await ask('previous plot cross')).ok,false);
  assert.match((await ask('next plot cross')).text,/Cross 2 of 3.*crossed below/);
  assert.match((await ask('widest gap')).text,/Widest gap.*= -3\./);
  assert.match((await ask('smallest gap')).text,/Narrowest gap.*= 0\./);
  assert.match((await ask('reverse the plot comparison')).text,/plot 2 was above on 2, below on 3/);
  assert.deepEqual(writes,[]);
});
test('preview spread in a separate pane, require explicit edits and allow undo',async t=>{
  const {ask,writes}=await page(t);
  await ask('compare both plots');
  assert.match((await ask('preview that spread?')).text,/original is unchanged/);
  assert.match((await ask('preview that spread as a histogram')).text,/overlay=false.*plot\.style_histogram.*hline\(0/s);
  await ask('undo');
  assert.equal((await ask('compare both plots')).ok,true);
  assert.deepEqual(writes,[]);
});
test('no crossing through a time gap or outside the chosen interval',async t=>{
  const {ask,rows}=await page(t);
  for(const b of rows.slice(0,8))b.time-=60;
  assert.match((await ask('compare plot 1 with plot 2 over 5 bars')).text,/1 up, 0 down.*1 time gaps/);
  assert.match((await ask('compare plots 1 and 2 over 10 candles')).text,/need 12/);
  assert.equal((await ask('compare plots 1 and 1')).ok,false);
});
test('refuse changed evidence, panel switches and expired references',async t=>{
  const {ask,rows,state,writes,advance}=await page(t);
  await ask('compare both lines');
  rows[4].high++;
  assert.match((await ask('preview that spread')).text,/sample changed/);
  await ask('compare both plots');
  state.activeChart++;
  assert.match((await ask('last line cross')).text,/Return to the chart/);
  state.activeChart--;
  await ask('compare both plots');
  advance(120000);
  assert.match((await ask('latest gap')).text,/last two minutes/);
  assert.deepEqual(writes,[]);
});
