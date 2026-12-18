'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {compare}=require('../scripts/pine-conformance.cjs');
const caseA=require('./fixtures/pine/magnifier-short-limit.json');
// Documented TradingView ladder, checked with synthetic time-based OHLC:
// https://www.tradingview.com/support/solutions/43000669285-what-is-bar-magnifier-backtesting-mode/
function fixture(baseSec,magnifierSec){
 const f=structuredClone(caseA);
 f.id='synthetic-magnifier-'+baseSec+'-'+magnifierSec;f.baseSec=baseSec;
 const start=caseA.bars[0].time;
 f.bars.forEach((bar,i)=>{bar.time=start+i*baseSec;});
 f.options.magnifierSec=magnifierSec;
 f.options.magnifierBars=f.bars.flatMap((bar,i)=>{
  const prior=caseA.options.magnifierBars.slice(i*3,i*3+3);
  return Array.from({length:Math.ceil(baseSec/magnifierSec)},(_,j)=>{
   const q=j<3?prior[j]:{open:bar.close,high:bar.close,low:bar.close,close:bar.close};
   return {...q,time:bar.time+j*magnifierSec};
  });
 });
 Object.assign(f.reference.trades[0],{t0:f.bars[1].time,t1:f.bars[1].time+magnifierSec});
 return f;
}
test('documented 5m/30s and 30m/5m configurations preserve exact synthetic fill sequencing',()=>{
 for(const [base,lower] of [[300,30],[1800,300]]){
  const report=compare(fixture(base,lower));
  assert.equal(report.passed,true,JSON.stringify(report.diffs));
  assert.equal(report.checks,11);
 }
});
test('documented 15m/2m is not verified: non-divisor lower candles fail closed before using synthetic data',()=>{
 assert.throws(()=>compare(fixture(900,120)),/divide|factor|exact|divis/i);
});
