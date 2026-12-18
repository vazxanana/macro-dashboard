'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const HTF=require('../assets/astraea-htf');
const bars=Array.from({length:6},(_,i)=>({time:i*900,open:90,high:100,low:80,close:90}));
const lower=step=>Array.from({length:bars.length*900/step+1},(_,i)=>({time:i*step,open:100+i,high:102+i,low:99+i,close:101+i}));
const feed={'self:300':lower(300),'self:60':lower(60),'self:120':lower(120)};
const run=(body,rows=feed)=>{
 const prepared=HTF.prepare(body,bars,MS,900,rows);
 return MS.run('pine',prepared.source,prepared.bars,{baseSec:900,scriptFirst:true,pointValue:1,externalSeries:prepared.externalSeries});
};
test('M15 Pine can consume ordered M5 and M1 OHLC/time tuple arrays without reading the next bar',()=>{
 const source=`//@version=6
indicator("Aligned intrabars")
[oo,hh,ll,cc,tt] = request.security_lower_tf(syminfo.tickerid, "5", [open, high, low, close, time])
[o1,c1] = request.security_lower_tf(syminfo.tickerid, "1", [open, close])
plot(oo.first())
plot(hh.last())
plot(ll.first())
plot(cc.last())
plot(tt.last())
plot(o1.first())
plot(c1.last())
plot(cc.size())
plot(c1.size())`;
 assert.deepEqual(HTF.requirements(source,900),[{symbol:'self',sec:300},{symbol:'self',sec:60}]);
 const r=run(source);
 assert.deepEqual(r.plots.map(p=>p.v[0]),[100,104,99,103,600000,100,115,3,15]);
 assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[115,119,114,118,5100000,175,190,3,15]);
});
test('sparse M1 tuples preserve aligned fields and never backfill a missing window',()=>{
 const source=`//@version=6
indicator("Sparse tuple")
[oo,cc,tt] = request.security_lower_tf(syminfo.tickerid, "1",[open,close,time])
plot(oo.size())
plot(cc.size() > 0 ? cc.last() : na)
plot(tt.size() > 0 ? tt.last() : na)`;
 const r=run(source,{'self:60':feed['self:60'].filter(x=>x.time!==840&&(x.time<900||x.time>=1800))});
 assert.deepEqual(r.plots.map(p=>p.v.slice(0,3)),[[14,0,15],[114,null,145],[780000,null,2640000]]);
});
test('a price-informed M5 tuple strategy executes the order only at next M15 open',()=>{
 const source=`//@version=6
strategy("Tuple trigger")
[oo, cc] = request.security_lower_tf(syminfo.tickerid,"5",[open,close])
if bar_index==0 and cc.last()-oo.first()==3
    strategy.entry("Lot",strategy.long,qty=cc.size())
if bar_index==2
    strategy.close("Lot")
plot(cc.last())`;
 assert.deepEqual(run(source).strategy.trades.map(t=>[t.id,t.qty,t.i,t.j]),[['Lot',3,1,3]]);
 assert.throws(()=>run(source.replace('"5"','"2"')),/divides the chart timeframe/);
});
