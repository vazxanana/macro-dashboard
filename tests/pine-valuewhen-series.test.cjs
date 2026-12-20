'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=[10,16,12,30,24,40].map((x,i)=>({time:1700000000+i*60,open:x,high:x+1,low:x-1,close:x}));
function plots(pine){
  const source='//@version=6\nindicator("Event samples")\n'+pine;
  return MS.run('pine',source,bars).plots.map(p=>p.v);
}
test('valuewhen samples the bar-by-bar change at matching events, not change between events',()=>{
  assert.deepEqual(plots(`
plot(ta.valuewhen(bar_index % 2 == 1, ta.change(close), 0))
plot(ta.valuewhen(bar_index % 2 == 1, ta.change(close), 1))`),[
    [null,6,6,18,18,16],
    [null,null,null,6,6,18]
  ]);
});
test('valuewhen warms a rolling source on nonmatching bars before its first sample',()=>{
  assert.deepEqual(plots('plot(ta.valuewhen(bar_index % 2 == 1, ta.sma(close, 2), 0))'),[
    [null,13,13,21,21,32]
  ]);
});
test('a matching event with an na sample still occupies its occurrence',()=>{
  assert.deepEqual(plots(`
source = bar_index == 3 ? na : close
plot(ta.valuewhen(bar_index % 2 == 1, source, 0))
plot(ta.valuewhen(bar_index % 2 == 1, source, 1))`),[
    [null,16,16,null,null,40],
    [null,null,null,16,16,null]
  ]);
});
