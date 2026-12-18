'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const HTF=require('../assets/astraea-htf');
const ramp=(count,seconds)=>Array.from({length:count},(_,i)=>({time:i*seconds,open:i+1,high:i+1,low:i+1,close:i+1}));
test('long SMA computes a 4,000-sample window over 25,000 bars without raising the script budget',()=>{
 const r=MS.run('pine','//@version=6\nindicator("Long SMA")\nplot(ta.sma(close,4000))',ramp(25000,60),{baseSec:60});
 assert.deepEqual(r.plots[0].v.slice(3998,4002),[null,2000.5,2001.5,2002.5]);
 assert.equal(r.plots[0].v.at(-1),23000.5);
});
test('compound strategy: confirmed HTF, sparse expanding SMA, array sizing and historical market orders',()=>{
 const src=`//@version=6
strategy("Compound long lookback")
confirmed = request.security(syminfo.tickerid, "60", close[1], lookahead=barmerge.lookahead_on)
lookback = bar_index < 9000 ? 1000 : 4000
mean = ta.sma(bar_index % 2 == 0 ? confirmed : na, lookback)
units = array.from(1,2)
if bar_index == 10000 and mean > 0
    strategy.entry("E",strategy.long,qty=units.last())
if bar_index == 10010
    strategy.close("E")
plot(mean)
`;
 const p=HTF.prepare(src,ramp(12000,900),MS,900);
 const r=MS.run('pine',p.source,p.bars,{baseSec:900,scriptFirst:true,pointValue:1,externalSeries:p.externalSeries});
 assert.equal(r.plots[0].v[8999],7998); // last 500 complete hourly values before length change
 assert.equal(r.plots[0].v.at(-1),7998); // (4000 + 11996) / 2
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.entry,t.exit]),[[10001,10011,2,10002,10012]]);
});
