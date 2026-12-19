'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const price=(x,i)=>({time:1704067200+i*60,open:x,high:x,low:x,close:x});
const bars=[1,2,3,4,5,6,7,8,9].map(price);
const run=(body,rows=bars,options={},version=6)=>MS.run('pine','//@version='+version+'\nindicator("Parameter history")\n'+body,rows,{baseSec:60,...options});
const plots=r=>r.plots.map(o=>o.v);
test('typed parameter history reads latest committed invocation as of each chart offset',()=>{
 const code='lag(float x,int k)=>x[k]\nplot(bar_index%3==0?lag(close,1):na)\nplot(bar_index%3==0?lag(close,2):na)\nplot(bar_index%3==0?lag(close,4):na)\nplot(close[2])';
 for(const version of [5,6])assert.deepEqual(plots(run(code,bars,{},version)),[
  [null,null,null,1,null,null,4,null,null],[null,null,null,1,null,null,4,null,null],
  [null,null,null,null,null,null,1,null,null],[null,null,1,2,3,4,5,6,7],
 ]);
});
test('call sites are independent and an invoked NA is a committed datapoint',()=>{
 const code=`lag(float x)=>x[1]
a=bar_index%2==0?lag(close):na
b=bar_index%2==0?lag(close*10):na
x=bar_index==2?na:close
c=bar_index%2==0?lag(x):na
plot(a)
plot(b)
plot(c)`;
 assert.deepEqual(plots(run(code)),[
  [null,null,1,null,3,null,5,null,7],[null,null,10,null,30,null,50,null,70],
  [null,null,1,null,null,null,5,null,7],
 ]);
});
test('if the parameter is read conditionally its scope still commits each closing invocation',()=>{
 const code='lag(float x)=>bar_index%2==0?x[1]:na\nplot(lag(close))';
 assert.deepEqual(plots(run(code)),[[null,null,2,null,4,null,6,null,8]]);
});
test('an intrabar-only invocation leaves no prior parameter sample on the next bar',()=>{
 const feed=bars.slice(0,4).concat({time:bars[4].time,open:5,high:9,low:4,close:4},price(8,5));
 const ticks=[
  [{open:5,high:9,low:5,close:9,confirmed:false},{open:5,high:9,low:4,close:4,confirmed:true}],
  [{open:8,high:8,low:8,close:8,confirmed:true}],
 ];
 const code='prev(float x)=>x[1]\nplot(bar_index==0 or close>=8?prev(close):na)';
 assert.deepEqual(run(code,feed,{realtimeBars:ticks}).realtimeTrace.map(t=>t.values),[[1],[null],[1]]);
});
