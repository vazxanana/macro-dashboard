import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const compare='compare scan ranges';
async function fixture(){
  const fail=()=>assert.fail('a range comparison must never operate a chart');
  function panel(hours,TZ){
    const range={from:0,to:hours.length-1},scale={getVisibleLogicalRange:()=>range,setVisibleLogicalRange:fail};
    return {hours,TZ,range,chart:{timeScale:()=>scale},market:()=> 'nas100',interval:()=> '1h',replay:()=>null,
      bars:()=>hours.map(h=>({time:1704067200+h*3600+TZ}))};
  }
  const a=panel([0,1,2,4,5],3600),b=panel([1,2,3,4,6],-18000),rows=[a,b];
  const scope={chartState:()=>({ready:true,activeChart:2,layout:2,market:b.market(),frame:b.interval()}),
    drawingChart:s=>rows[s.activeChart-1]};
  const env={previewScope:scope,page:{hands:{state:()=>({n:2,act:1,k:b.market(),tf:b.interval(),replay:b.replay()}),layout:fail},pet:{do:fail}}};
  const ask=q=>{const req=C.turn(q,env);assert.deepEqual(req?.actions,[],q);return req.run();};
  assert.equal((await ask('pin panel one for the scan')).ok,true);
  return {a,b,ask,env};
}
test('align opens in UTC across different chart offsets and preserve holes',async()=>{
  const {ask}=await fixture();
  assert.match((await ask(compare)).text,/3 matching opens.*01:00:00 UTC.*04:00:00 UTC/);
  assert.match((await ask('which opens differ?')).text,/Panel 1 alone has 1.*05:00:00 UTC.*Panel 2 alone has 1.*03:00:00 UTC.*does not establish/);
  assert.match((await ask('what percentage overlaps?')).text,/3 of 5 visible opens \(60%\).*3 of 5/);
  assert.match((await ask('what is the latest matching candle?')).text,/04:00:00 UTC.*still be forming/);
});
test('use candle centres within fractional bounds and ignore empty margins',async()=>{
  const {a,b,ask}=await fixture();
  a.range.from=.5;a.range.to=3.9;b.range.from=-100;b.range.to=100;
  assert.match((await ask('compare scan candle coverage')).text,/3 of 3 visible opens \(100%\).*3 of 5/);
  assert.match((await ask('which panel shows more bars?')).text,/Panel 2 shows 2 more candles/);
  assert.match((await ask('how many candles are off screen?')).text,/Both start together.*Panel 2 ends later.*1 earlier and 1 later.*0 earlier and 0 later/);
});
test('fresh views for followups and different markets or frames labelled',async()=>{
  const {b,ask}=await fixture();
  b.interval=()=> '4h';
  assert.match((await ask(compare)).text,/Different markets or intervals/);
  b.range.from=1;
  assert.match((await ask('which panel goes further back?')).text,/Panel 1 starts earlier/);
  b.market=()=> 'xau';
  assert.equal((await ask('which opens differ?')).ok,false);
  assert.match((await ask(compare)).text,/xau 4h.*Different markets/);
});
test('distinguish overlap without matching opens from disjoint spans',async()=>{
  const {b,ask}=await fixture();
  b.hours.splice(0,5,.5,1.5,2.5,3.5,4.5);
  assert.match((await ask(compare)).text,/overlap.*No visible candles open at exactly/);
  b.hours.splice(0,5,10,11,12,13,14);
  assert.match((await ask('refresh scan range comparison')).text,/don’t overlap.*Panel 1 ends before/);
});
test('reject unverifiable time scales, timestamps, replay and empty charts',async()=>{
  for(const change of [
    b=>b.hours[2]=NaN,b=>b.hours[3]=2,b=>b.range.to=Infinity,b=>b.TZ='unknown',
    b=>b.chart=null,b=>b.hours.length=0,b=>b.replay=()=>true,b=>Object.assign(b.range,{from:8,to:9})
  ]){
    const {b,ask}=await fixture();change(b);
    assert.equal((await ask(compare)).ok,false,String(change));
  }
});
test('a followup belongs to this conversation and ends on an unrelated turn',async()=>{
  const f=await fixture(),other=await fixture();
  await f.ask(compare);
  assert.ok(!C.turn('which opens differ?',other.env));
  await f.ask('show pinned scan panel');
  assert.ok(!C.turn('which opens differ?',f.env));
});
