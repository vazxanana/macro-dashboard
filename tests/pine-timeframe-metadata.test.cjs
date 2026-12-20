'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const fields=['isticks','isseconds','isminutes','isintraday','isdaily','isweekly','ismonthly','isdwm'];
const bars=sec=>Array.from({length:8},(_,i)=>({time:i*sec,open:100,high:100,low:100,close:100}));
const run=(body,sec=60,v=6,h='indicator("Timeframe metadata")',opts={})=>MS.run('pine','//@version='+v+'\n'+h+'\n'+body,bars(sec),{baseSec:sec,...opts});
const first=r=>r.plots.map(p=>p.v[0]);
test('fixed chart timeframes expose the correct multiplier, unit flags and versioned period',()=>{
 for(const [v,sec,period,m,yes] of [
  [6,30,'30S',30,['isseconds','isintraday']],
  [6,14400,'240',240,['isminutes','isintraday']],
  [6,86400,'1D',1,['isdaily','isdwm']],
  [5,86400,'D',1,['isdaily','isdwm']],
  [6,172800,'2D',2,['isdaily','isdwm']],
  [6,604800,'1W',1,['isweekly','isdwm']],
  [5,604800,'W',1,['isweekly','isdwm']],
 ]){
  const script=['plot(timeframe.period == "'+period+'"?1:0)','plot(timeframe.multiplier)',...fields.map(f=>'plot(timeframe.'+f+'?1:0)')].join('\n');
  assert.deepEqual(first(run(script,sec,v)),[1,m,...fields.map(f=>+yes.includes(f))],period);
 }
});
test('timeframe.in_seconds converts documented fixed units and defaults to the chart timeframe',()=>{
 const inputs=['','""','timeframe="30S"','"60"','"D"','"2D"','"1W"'];
 assert.deepEqual(first(run(inputs.map(x=>'plot(timeframe.in_seconds('+x+'))').join('\n'),900)),[900,900,30,3600,86400,172800,604800]);
 for(const x of ['"1H"','"7S"','"3651D"','"1M"','"10T"'])
  assert.throws(()=>run('plot(timeframe.in_seconds('+x+'))'),/Unsupported timeframe/);
});
test('a timeframe check selects only the intended strategy schedule',()=>{
 const code='if timeframe.isminutes and timeframe.in_seconds() == timeframe.in_seconds("15") and bar_index == 1\n    strategy.entry("L",strategy.long)\nif bar_index==4\n    strategy.close("L")';
 const opts={scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1};
 assert.deepEqual(run(code,900,6,'strategy("Schedule")',opts).strategy.trades.map(t=>[t.i,t.j]),[[2,5]]);
 assert.deepEqual(run(code,3600,6,'strategy("Schedule")',opts).strategy.trades,[]);
});
