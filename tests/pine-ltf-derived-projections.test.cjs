'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script'),HTF=require('../assets/astraea-htf');
const outer=Array.from({length:6},(_,i)=>({time:i*300,open:40,high:45,low:35,close:40}));
const lower=Array.from({length:32},(_,i)=>({time:i*60,open:100+i*i,high:102+i*i,low:99+i*i,close:101+i*i}));
const base=300;
function run(code,chart=outer,rows=lower){
 const p=HTF.prepare(code,chart,MS,base,{'self:60':rows});
 return MS.run('pine',p.source,p.bars,{baseSec:base,externalSeries:p.externalSeries,pointValue:1,scriptFirst:true});
}
const direct=`//@version=6
indicator("Small candle moves")
moves = request.security_lower_tf(syminfo.tickerid,"1",ta.change(close))
plot(moves.first())
plot(moves.last())
plot(moves.size())`;
test('documented lower timeframe change uses actual 1m differences before grouping to 5m',()=>{
 assert.deepEqual(HTF.requirements(direct,base),[{symbol:'self',sec:60}]);
 const r=run(direct);
 assert.deepEqual(r.plots.map(p=>p.v.slice(0,3)),[[null,9,19],[7,17,27],[5,5,5]]);
 assert.deepEqual(run(direct,outer.slice(0,5)).plots.map(p=>p.v),r.plots.map(p=>p.v.slice(0,5)));
});

test('mixed lower tuples align raw, change, rolling and time columns without filling missing bars',()=>{
 const source=`//@version=6
indicator("Mixed tuple request")
[c,m,e,t] = request.security_lower_tf(syminfo.tickerid,"1",[close,ta.change(close,2),ta.ema(close,3),time])
plot(c.size())
plot(m.size())
plot(e.size())
plot(t.size())
plot(c.last())
plot(m.last())
plot(e.last())
plot(t.last())
plot(ta.ema(c.last(),3))`;
 // Drop three intrabars inside the middle window, including its final close.
 const rows=lower.filter((_,i)=>![5,6,9].includes(i));
 assert.deepEqual(HTF.requirements(source,base),[{symbol:'self',sec:60}]);
 const r=run(source,outer,rows);
 for(const p of r.plots.slice(0,4))assert.deepEqual(p.v.slice(0,3),[5,2,5]);
 assert.deepEqual([4,5,7,8].map(i=>r.plots[i].v[1]),[165,48,480000,null]);
 assert.ok(Math.abs(r.plots[6].v[1]-1775/12)<1e-9);
 assert.notEqual(r.plots[6].v[1],r.plots[8].v[1]);
});

test('closed lower differences support sparse warmup and strategies only fill at the next chart open',()=>{
 const strict=`//@version=6
strategy("Derived tuple entry")
[cl,moves] = request.security_lower_tf(syminfo.tickerid,"1",[close,ta.change(close)])
if bar_index == 0 and moves.last() == 5
    strategy.entry("Lot",strategy.long,qty=cl.size())
if bar_index == 2
    strategy.close("Lot")`;
 assert.deepEqual(run(strict,outer,lower.slice(0,4)).strategy.trades.map(t=>[t.qty,t.i,t.j]),[[4,1,3]]);
 assert.throws(()=>run(strict.replace('[close,ta.change(close)]','[close,ta.change(close)[1]]')),/not security_lower_tf arguments/);
});

const warmup=`//@version=6
indicator("True lower warmup")
[e,s,a,c] = request.security_lower_tf(syminfo.tickerid,"1",[ta.ema(close,3),ta.sma(close,3),ta.atr(3),ta.change(close)])
plot(e.size())
plot(s.size())
plot(a.size())
plot(c.size())
plot(e.size()>0 ? e.last() : na)
plot(s.size()>0 ? s.last() : na)
plot(a.size()>0 ? a.last() : na)
plot(c.size()>0 ? c.last() : na)`;
test('empty compared data delivers four aligned empty arrays; a missing feed still fails',()=>{
 assert.deepEqual(run(warmup,outer,[]).plots.map(p=>p.v),[0,0,0,0,null,null,null,null].map(x=>Array(outer.length).fill(x)));
 assert.throws(()=>HTF.prepare(warmup,outer,MS,base,{}),/Load comparison candles for self at 60 seconds/);
});
test('one to four intrabars retain the exact rolling indicator warmup without synthetic candles',()=>{
 // Calculated from closes 101,102,105,110 and ranges 3,3,4,6.
 const expected=[
  [null,null,null,null],
  [null,null,null,1],
  [308/3,308/3,10/3,3],
  [319/3,317/3,38/9,5],
 ];
 for(let n=1;n<=4;n++){
  const columns=run(warmup,outer,lower.slice(0,n)).plots.map(p=>p.v);
  assert.deepEqual(columns.slice(0,4).map(col=>col[0]),[n,n,n,n]);
  for(let i=4;i<8;i++){
   const target=expected[n-1][i-4];
   if(target===null)assert.equal(columns[i][0],null);
   else assert.ok(Math.abs(columns[i][0]-target)<1e-12);
   assert.ok(columns[i].slice(1).every(value=>value===null));
  }
 }
 const shortScalar='indicator("Scalar")\nprojected = request.security_lower_tf(syminfo.tickerid,"1",ta.ema(close,3))\nplot(projected.size() > 0 ? projected.first() : na)';
 assert.equal(run(shortScalar,outer,lower.slice(0,1)).plots[0].v[0],null);
});
test('requested change stays lower-only and original chart/regular security minimums remain',()=>{
 const htf='indicator("Higher")\nplot(request.security(syminfo.tickerid,"15",ta.change(close)))';
 assert.throws(()=>HTF.requirements(htf,base),/Use request.security/);
 const regular='indicator("Regular")\nplot(request.security(syminfo.tickerid,"1",ta.ema(close,3)))';
 assert.throws(()=>run(regular,outer,lower.slice(0,4)),/Need at least five complete/);
 assert.throws(()=>MS.run('pine','indicator("Chart")\nplot(close)',lower.slice(0,4),{baseSec:60}),/No candles to run on yet/);
});
