import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const changes='what changed since the comparison?',first='inspect the first shared candle',same='show the same shared candle';
async function pair(interval='1h'){
  const fail=()=>assert.fail('read only');
  function panel(hours,tz,tf){
    const range={from:0,to:hours.length-1};
    const data=hours.map(h=>({time:1704067200+h*3600+tz,open:h+1,high:h+5,low:h,close:h+2}));
    return {range,data,TZ:tz,market:()=> 'nas100',interval:()=>tf,bars:()=>data,replay:()=>null,
      chart:{timeScale:()=>({getVisibleLogicalRange:()=>range,setVisibleLogicalRange:fail})}};
  }
  const a=panel([0,1,2,4,5],3600,'1h'),b=panel([1,2,3,4,6],-18000,interval);
  const scope={chartState:()=>({ready:true,activeChart:2,layout:2,market:b.market(),frame:b.interval()}),
    drawingChart:s=>[a,b][s.activeChart-1]};
  const env={previewScope:scope,page:{hands:{state:()=>({n:2,act:1,k:b.market(),tf:b.interval()}),layout:fail},pet:{do:fail}}};
  const ask=q=>{const task=C.turn(q,env);assert.deepEqual(task?.actions,[],q);return task.run();};
  await ask('pin panel one for a scan');
  await ask('compare scan ranges');
  return {a,b,ask};
}
test('keep a fixed reference until explicitly refreshed even while answering followups',async()=>{
  const {ask,b}=await pair();
  b.range.from=1;
  await ask('which panel starts earlier?');
  assert.match((await ask(changes)).text,/Panel 1 unchanged.*Panel 2 went from 5 to 4.*Shared coverage went from 3 to 2/);
  await ask('refresh scan range comparison');
  assert.match((await ask(changes)).text,/Shared coverage unchanged \(2 opens\)/);
});
test('detect substituted timestamps with unchanged counts and disjoint windows',async()=>{
  const {ask,a,b}=await pair();
  a.data[2].time+=3600;
  assert.match((await ask(changes)).text,/went from 5 to 5.*1 added.*03:00:00 UTC.*1 removed.*02:00:00 UTC/);
  b.range.from=3.5;
  assert.match((await ask(changes)).text,/Shared coverage went from 3 to 0/);
});
test('distinguish edge differences from gaps inside the overlap',async()=>{
  const {ask}=await pair();
  assert.match((await ask('explain the gaps')).text,/Panel 1 has 1 open outside.*1 unmatched inside.*05:00:00 UTC.*Panel 2 has 1.*03:00:00 UTC.*cannot confirm a feed outage/);
});
test('inspect exact shared timestamps in UTC and navigate nonconsecutive opens',async()=>{
  const {ask,b}=await pair();
  assert.equal((await ask('inspect the next shared candle')).ok,false);
  assert.match((await ask(first)).text,/1 of 3.*01:00:00 UTC.*open 2, high 6, low 1, close 3.*prices match/);
  assert.equal((await ask('inspect the previous shared candle')).ok,false);
  b.data[1].close=5;
  assert.match((await ask('inspect the next shared candle')).text,/2 of 3.*02:00:00 UTC.*fields differ — close/);
  assert.match((await ask('show shared candle number 3')).text,/04:00:00 UTC/);
  assert.equal((await ask('show shared candle 4')).ok,false);
  assert.match((await ask('show the previous matching candle')).text,/02:00:00 UTC/);
});
test('track the same timestamp after a pan and refuse to silently substitute a new one',async()=>{
  const {ask,a}=await pair();
  await ask('inspect shared candle 2');
  a.range.from=2;
  assert.match((await ask(same)).text,/1 of 2.*02:00:00 UTC/);
  a.range.from=3;
  assert.match((await ask(same)).text,/no longer visible/);
});
test('do not claim equivalence across different intervals, validate OHLC, flag forming tail',async()=>{
  const {ask,b}=await pair('4h');
  b.data.pop();
  assert.match((await ask('compare the latest matching candle')).text,/Only the opening time.*still be forming/);
  b.data[0].high=-100;
  assert.equal((await ask(first)).ok,false);
  assert.match((await ask(same)).text,/04:00:00 UTC/);
  b.data[0].high=NaN;
  assert.equal((await ask(first)).ok,false);
});
