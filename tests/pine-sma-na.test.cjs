'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const prices=[10,20,30,40,50,60,70];
const bars=prices.map((x,i)=>({time:i*60,open:x,high:x,low:x,close:x}));
const script=body=>'//@version=6\nindicator("SMA gaps")\n'+body;
test('ta.sma skips na bars and keeps the last full valid window',()=>{
  const r=MS.run('pine',script('plot(ta.sma(bar_index % 2 == 0 ? close : na, 2))'),bars);
  assert.deepEqual(r.plots[0].v,[null,null,20,20,40,40,60]);
});
test('ta.sma keeps older valid samples when a series length expands',()=>{
  const r=MS.run('pine',script('size = bar_index < 4 ? 1 : 3\nplot(ta.sma(bar_index % 2 == 0 ? close : na, size))'),bars);
  assert.deepEqual(r.plots[0].v,[10,10,30,30,30,30,50]);
});
test('replayed SMA does not retain a provisional sample after rollback',()=>{
  const input=bars.slice(0,5).concat({time:300,open:60,high:63,low:59,close:59});
  const realtimeTicks=[{open:60,high:63,low:60,close:63,confirmed:false},{open:60,high:63,low:59,close:59,confirmed:true}];
  const r=MS.run('pine',script('plot(ta.sma(close > 60 or bar_index % 2 == 0 ? close : na, 2))'),input,{baseSec:60,realtimeTicks});
  assert.deepEqual(r.realtimeTrace.map(t=>t.values),[[56.5],[40]]);
});
