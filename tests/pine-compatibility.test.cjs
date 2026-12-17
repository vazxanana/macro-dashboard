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

test('Pine arrays, maps and matrices retain state across candles',()=>{
 const B=bars(0,10,60);
 const code='//@version=6\nindicator("Collections")\nvar array<float> a = array.new<float>(0)\nvar map<string, float> m = map.new<string,float>()\nvar matrix<float> z = matrix.new<float>(2,2,0)\narray.push(a,close)\nmap.put(m,"last",array.get(a,array.size(a)-1))\nmatrix.set(z,1,0,map.get(m,"last"))\nplot(matrix.get(z,1,0))\nplot(array.size(a))';
 const q=MS.run('pine',code,B);assert.deepEqual(q.plots[0].v,B.map(b=>b.close));assert.deepEqual(q.plots[1].v,B.map((_,i)=>i+1));
 const short=MS.run('pine',code,B.slice(0,5));assert.deepEqual(short.plots[0].v,q.plots[0].v.slice(0,5));
 assert.throws(()=>MS.run('pine','indicator("Size")\na=array.new_float(10001)\nplot(array.size(a))',B),/out of bounds|size limit/i);
});
test('switch expressions and conditional switch branches',()=>{
 const B=bars(0,10,60);
 const code='//@version=6\nindicator("Switch")\nx = switch bar_index % 2\n    0 => 10\n    => 20\ny = switch\n    close > 105 => 3\n    => 1\nplot(x)\nplot(y)';
 const q=MS.run('pine',code,B);assert.deepEqual(q.plots[0].v,[10,20,10,20,10,20,10,20,10,20]);assert.deepEqual(q.plots[1].v,B.map(b=>b.close>105?3:1));
});
test('DXY adapter accepts only supplied actual comparison bars',()=>{
 const B=bars(0,48,900),source='indicator("DXY")\nplot(request.security("TVC:DXY","60",close))';
 assert.deepEqual(HTF.requirements(source),[{symbol:'dxy',sec:3600}]);assert.throws(()=>HTF.prepare(source,B,MS,900),/Load comparison candles/);
 const ext=bars(0,12,3600),p=HTF.prepare(source,B,MS,900,{'dxy:3600':ext});const q=MS.run('pine',p.source,B,{externalSeries:p.externalSeries});
 assert.equal(q.plots[0].v[2],null);assert.equal(q.plots[0].v[3],ext[0].close);
});

test('Pine persistent locals initialize on first execution, update through lexical scopes and isolate call sites',()=>{
 const B=bars(0,6,60);
 const cases=[
  ['//@version=6\nindicator("Local")\ncount(step) =>\n    var int total = 0\n    total += step\n    total\nplot(count(1))\nplot(count(10))',[[1,2,3,4,5,6],[10,20,30,40,50,60]]],
  ['//@version=6\nindicator("Conditional")\nx=0\nif bar_index % 2 == 0\n    var int total = 0\n    total += 1\n    x := total\nplot(x)',[[1,0,2,0,3,0]]],
  ['//@version=6\nindicator("Nested")\ncount() =>\n    var int x = 0\n    if close > 0\n        x += 2\n    x\nplot(count())',[[2,4,6,8,10,12]]],
  ['//@version=6\nindicator("Reset")\ncount() =>\n    int x = 0\n    x += 2\n    x\nplot(count())',[[2,2,2,2,2,2]]]
 ];
 for(const [source,expected] of cases){
  assert.deepEqual(MS.run('pine',source,B).plots.map(p=>p.v),expected);
  assert.deepEqual(MS.run('pine',source,B.slice(0,5)).plots.map(p=>p.v),expected.map(p=>p.slice(0,5)));
 }
});
