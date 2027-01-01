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
const query='check plot one above 100 and plot two at least 100 over six candles';
test('track simultaneous matches and preserve focus across trials',async t=>{
 const {ask,writes}=await page(t);
 const r=await ask(query);
 assert.match(r.text,/3 of 6 usable closes matched all conditions.*2 observed runs/);
 assert.match(r.text,/Sole misses by condition • 1 = 2, 2 = 0/);
 assert.doesNotMatch(r.text,/1000/);
 assert.match((await ask('longest joint run')).text,/Joint run 1 of 2.*2 consecutive closes.*First to miss • condition 1/s);
 assert.match((await ask('what if condition two was 101')).text,/2 of 6.*Change in matching closes • -1/s);
 assert.match((await ask('what changed since then')).text,/Change since this run to the latest close • 1 0, 2 -2.*Joint run 1/s);
 assert.match((await ask('when did all my conditions last match')).text,/Joint run 2 of 2.*Still matching/s);
 assert.deepEqual(writes,[]);
});
test('handle two limits on one plot and conflicting trials',async t=>{
 const {ask}=await page(t);
 assert.match((await ask('plot one at least 103 and plot one at most 103 in six closes')).text,/3 of 6/);
 assert.match((await ask('what if threshold 1 was 104')).text,/cannot be/);
 assert.match((await ask('first joint run')).text,/Joint run 1 of 2/);
 assert.match((await ask('plot one above 100 and plot one at most 100')).text,/cannot be/);
});
test('a gap separates runs and stale samples cannot supply new evidence',async t=>{
 const {ask,rows,advance}=await page(t);
 for(const b of rows.slice(0,7))b.time-=60;
 assert.match((await ask(query)).text,/3 observed runs.*1 time gaps/);
 assert.match((await ask('first joint run')).text,/End unconfirmed/);
 rows[1].close++;
 assert.match((await ask('next joint run')).text,/sample changed/);
 await ask(query);advance(120000);
 assert.match((await ask('previous joint run')).text,/expired/);
});
