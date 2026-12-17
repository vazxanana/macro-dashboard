'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js'),HTF=require('../assets/astraea-htf.js');
const bars=(start,n,sec)=>Array.from({length:n},(_,i)=>({time:start+i*sec,open:100+i,high:102+i,low:99+i,close:101+i}));
test('Pine v6 timeframe guard runs only on the required interval',()=>{
 const code='//@version=6\nindicator("Guard")\nif timeframe.period != "15"\n    runtime.error("15m only")\nplot(close)';
 assert.equal(MS.run('pine',code,bars(0,12,900)).plots[0].v[0],101);
 assert.throws(()=>MS.run('pine',code,bars(0,12,60)),/15m only/);
});
test('New York session follows daylight saving time',()=>{
 const code='//@version=6\nindicator("Session")\nplot(not na(time(timeframe.period, "0930-1600:23456", "America/New_York")) ? 1 : 0)';
 for(const day of ['2026-01-05','2026-07-06']){
  const start=Date.parse(day+'T13:00:00Z')/1000,B=bars(start,20,900);
  const values=MS.run('pine',code,B).plots[0].v;
  assert.equal(values.indexOf(1),day.includes('-01-')?6:2);
 }
});
test('confirmed HTF tuple does not expose the incomplete higher bar',()=>{
 const B=bars(0,48,900),code='//@version=6\nindicator("Tuple")\n[a,b] = request.security(syminfo.tickerid, "60", [close[1], open[1]], lookahead=barmerge.lookahead_on)\nplot(a)\nplot(b)';
 const p=HTF.prepare(code,B,MS,900),v=MS.run('pine',p.source,B,{externalSeries:p.externalSeries}).plots;
 assert.deepEqual(v[0].v.slice(0,8),[null,null,null,null,104,104,104,104]);
 assert.equal(v[1].v[4],100);
 const short=HTF.prepare(code,B.slice(0,28),MS,900),vv=MS.run('pine',short.source,short.bars,{externalSeries:short.externalSeries}).plots;
 assert.deepEqual(vv[0].v,v[0].v.slice(0,28));
});
test('contract metadata is never fabricated',()=>{
 const code='indicator("Point value")\nplot(syminfo.pointvalue)',B=bars(0,12,900);
 assert.throws(()=>MS.run('pine',code,B),/contract point value/);
 assert.equal(MS.run('pine',code,B,{pointValue:20}).plots[0].v[0],20);
});
