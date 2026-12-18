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


test('Pine v6 conditional declarations, tuple results and reassignment',()=>{
 const B=bars(0,10,60);
 const code='//@version=6\nindicator("Conditional")\nx = if bar_index == 0\n    10\nelse if bar_index == 1\n    20\nelse\n    30\n[a,b] = switch bar_index % 2\n    0 => [high,low]\n    => [low,high]\n[c,d] = if bar_index % 2 == 0\n    [high,low]\nelse\n    [low,high]\nvar float first = if close > 0\n    close\nelse\n    0.0\nfloat z = na\nz := if bar_index > 1\n    close\nplot(x)\nplot(a)\nplot(b)\nplot(c)\nplot(d)\nplot(first)\nplot(z)';
 const q=MS.run('pine',code,B).plots.map(p=>p.v);
 assert.deepEqual(q[0],[10,20,30,30,30,30,30,30,30,30]);
 assert.deepEqual(q[1],B.map((b,i)=>i%2?b.low:b.high));
 assert.deepEqual(q[2],B.map((b,i)=>i%2?b.high:b.low));
 assert.deepEqual(q[3],q[1]);assert.deepEqual(q[4],q[2]);
 assert.deepEqual(q[5],B.map(()=>B[0].close));
 assert.deepEqual(q[6],B.map((b,i)=>i>1?b.close:null));
 const short=MS.run('pine',code,B.slice(0,5)).plots.map(p=>p.v);
 assert.deepEqual(short,q.map(v=>v.slice(0,5)));
});

test('Pine v6 loops return the last completed iteration, support break/continue and dynamic boundaries',()=>{
 const B=bars(0,5,60);
 const code='//@version=6\nindicator("Loops")\na = array.from(1,2,3,4,5)\ns = 0\nv = for [i,x] in a\n    if i == 1\n        continue\n    if i == 4\n        break\n    s += x\n    s\nlimit = 3\nz = for j = 0 to limit\n    limit := 1\n    j\nk = 0\nw = while k < 3\n    k += 1\n    k\nplot(v)\nplot(z)\nplot(w)';
 const q=MS.run('pine',code,B).plots.map(p=>p.v);
 assert.deepEqual(q,[B.map(()=>8),B.map(()=>1),B.map(()=>3)]);
 assert.deepEqual(MS.run('pine',code.replace('version=6','version=5'),B).plots[1].v,B.map(()=>3));
 assert.throws(()=>MS.run('pine','//@version=6\nindicator("Invalid")\nbreak\nplot(close)',B),/only valid inside a loop/);
});
test('local persistent conditional expression integrates with ordinary persistent state',()=>{
 const B=bars(0,6,60);
 const source='//@version=6\nindicator("Local conditional")\ncount() =>\n    var int x = if close > 0\n        1\n    else\n        0\n    x += 2\n    x\nplot(count())\nplot(count())';
 assert.deepEqual(MS.run('pine',source,B).plots.map(p=>p.v),[[3,5,7,9,11,13],[3,5,7,9,11,13]]);
});

test('offset scalar HTF request preserves the chart guard and uses only completed candles', () => {
  const B = bars(0, 48, 900);
  const src = [
    '//@version=6', 'indicator("Confirmed scalar")', 'if timeframe.period != "15"', '    runtime.error("wrong timeframe")',
    'c = request.security(syminfo.tickerid, "60", close[1], lookahead=barmerge.lookahead_on)',
    'm = request.security(syminfo.tickerid, "60", ta.ema(close, 2)[1], lookahead=barmerge.lookahead_on)',
    'plot(c)', 'plot(m)',
  ].join('\n');
  const run = (series) => {
    const p = HTF.prepare(src, series, MS, 900);
    return MS.run('pine', p.source, p.bars, {baseSec:900,externalSeries:p.externalSeries}).plots.map(o => o.v);
  };
  const full = run(B);
  assert.deepEqual(full[0].slice(0, 12), [null,null,null,null,104,104,104,104,108,108,108,108]);
  const emaAfterTwoHours = 104 + (108 - 104) * 2 / 3;
  const emaAfterThreeHours = emaAfterTwoHours + (112 - emaAfterTwoHours) * 2 / 3;
  assert.ok(Math.abs(full[1][12] - emaAfterThreeHours) < 1e-10);
  assert.deepEqual(run(B.slice(0, 27)), full.map(v => v.slice(0, 27)));
  assert.throws(() => HTF.prepare(src.replace('close[1]', 'close'), B, MS, 900), /lookahead/);
});
