'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const X=Array.from({length:15},(_,i)=>({time:i*60,open:100,high:100,low:100,close:100}));
X[3]={time:180,open:100,high:111,low:100,close:110};
X[4]={time:240,open:110,high:110,low:89,close:90};
X[5]={time:300,open:90,high:100,low:90,close:100};
const B=Array.from({length:5},(_,i)=>{const p=X.slice(i*3,i*3+3);return {time:i*180,open:p[0].open,high:Math.max(...p.map(x=>x.high)),low:Math.min(...p.map(x=>x.low)),close:p[2].close};});
const src='//@version=6\nstrategy("Magnifier",use_bar_magnifier=true)\nif bar_index == 0\n    strategy.entry("L",strategy.long,qty=1)\n    strategy.exit("X","L",stop=90,limit=110)\nplot(strategy.position_size)';
const opts={baseSec:180,magnifierSec:60,magnifierBars:X,scriptFirst:true,pointValue:1};
test('lower candle order resolves target-before-stop without inventing intrabar ticks',()=>{
 const r=MS.run('pine',src,B,opts),t=r.strategy.trades[0];assert.equal(t.why,'target');assert.equal(t.exit,110);assert.equal(t.t1,180);
 const coarse=MS.run('pine',src.replace('use_bar_magnifier=true','use_bar_magnifier=false'),B,opts);assert.equal(coarse.strategy.trades[0].why,'stop');
});
test('missing or inconsistent lower candles are rejected instead of quietly using chart OHLC',()=>{
 assert.throws(()=>MS.run('pine',src,B,{...opts,magnifierBars:X.filter((_,i)=>i!==4)}),/Incomplete Bar Magnifier/);
 assert.throws(()=>MS.run('pine',src,B,{...opts,magnifierBars:X.map((r,i)=>i===3?{...r,high:112}:r)}),/does not reconcile/);
 assert.throws(()=>MS.run('pine',src,B,{baseSec:180,scriptFirst:true,pointValue:1}),/selected lower timeframe/);
});
test('subbar limit entry followed by later target uses the actual later candle',()=>{
 const code=src.replace('qty=1','qty=1,limit=95').replace('stop=90,limit=110','stop=85,limit=99');
 const r=MS.run('pine',code,B,opts),t=r.strategy.trades[0];assert.equal(t.why,'target');assert.equal(t.entry,95);assert.equal(t.exit,99);assert.equal(t.t1,300);
});
