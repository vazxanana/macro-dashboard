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
test('time each threshold run and preserve the original while trying a stricter value',async t=>{
  const {ask,writes}=await page(t);
  const start=await ask('when did plot one cross above 100 over six candles?');
  assert.match(start.text,/3 of 6 usable closes matched.*2 confirmed crossings.*Latest close matched/);
  assert.doesNotMatch(start.text,/1000/);
  assert.match((await ask('longest threshold run')).text,/Run 1 of 2.*2 consecutive closes.*Left threshold range.*distance 3/s);
  assert.match((await ask('what if the threshold was 103')).text,/0 of 6.*matching closes • -3.*unchanged/);
  assert.match((await ask('trace that threshold run')).text,/Run 1 of 2/);
  assert.match((await ask('next threshold cross')).text,/Run 2 of 2.*Still matching/s);
  assert.equal((await ask('next threshold run')).ok,false);
  assert.match((await ask('previous threshold run')).text,/Run 1 of 2/);
  assert.deepEqual(writes,[]);
});
test('inclusive bounds allow equality, adjacent missing times suppress crossings',async t=>{
  const {ask,rows}=await page(t);
  assert.match((await ask('check plot 1 at least 103 over 6 candles')).text,/3 of 6/);
  for(const row of rows.slice(0,6))row.time-=60;
  const v=await ask('plot one above 100 over 6 candles');
  assert.match(v.text,/1 confirmed crossings, 2 observed runs.*1 time gaps/);
  assert.match((await ask('first threshold cross')).text,/Run 2 of 2/);
  // The first of the six candles closes at 100. The next one begins the
  // first match after the missing minute, not at the start of this window.
  assert.match((await ask('first threshold run')).text,/Run 1 of 2 .*Start unconfirmed after missing data/);
  assert.match((await ask('plot one above 100 over 5 candles')).text,/2 observed runs/);
  assert.match((await ask('first threshold run')).text,/Run 1 of 2 .*unknown at window start/);
});
test('plot threshold navigation refuses a changed sample and expired session',async t=>{
  const {ask,rows,advance}=await page(t);
  await ask('plot one below 100');
  rows[1].close++;
  assert.match((await ask('trace that threshold run')).text,/sample changed/);
  await ask('plot one below 100');
  advance(120000);
  assert.match((await ask('last threshold run')).text,/expired/);
});
