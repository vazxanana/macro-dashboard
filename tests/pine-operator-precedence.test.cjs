'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:100,low:100,close:100}));
function run(body,version=6){
 return MS.run('pine','//@version='+version+'\nindicator("Operators")\n'+body,bars);
}
// https://www.tradingview.com/pine-script-docs/language/operators/#operator-precedence
test('relational comparisons bind tighter than equality in Pine v5 and v6',()=>{
 for(const v of [5,6]){
  const r=run('plot(true == close > 0 ? 1:0)\nplot(false != close >= 100 ? 1:0)\nplot(true == close < 0 ? 1:0)',v);
  assert.deepEqual(r.plots.map(p=>p.v[0]),[1,1,0]);
 }
});
test('not can be used as a unary operand of an equality',()=>{
 const r=run('plot(true == not false ? 1:0)\nplot(not (close == 100) ? 1:0)');
 assert.deepEqual(r.plots.map(p=>p.v[0]),[1,0]);
});
// https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#cannot-repeat-parameters
test('duplicate named arguments retain the first in v5 and fail to parse in v6',()=>{
 const body='plot(close, "Duplicate", color=color.blue, linewidth=2, color=color.red)';
 const baseline=run('plot(close, "Duplicate", color=color.blue, linewidth=2)',5);
 assert.deepEqual(run(body,5).plots,baseline.plots);
 assert.throws(()=>run(body,6),/Duplicate named argument color/);
 assert.throws(()=>run('if false\n    a=math.pow(base=2, exponent=2, base=3)\nplot(close)',6),/Duplicate named argument base/);
});
