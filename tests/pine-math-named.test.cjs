'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[1,2,3,4,5].map((p,i)=>({time:1704067200+i*60,open:p,high:p,low:p,close:p}));
const run=expressions=>MS.run('pine','//@version=6\nindicator("Named math")\n'+expressions.map(e=>'plot('+e+')').join('\n'),bars).plots.map(p=>p.v);
// https://www.tradingview.com/pine-script-reference/v6/#fun_math.pow
test('named math arguments use the documented roles, even in reverse order',()=>{
 assert.deepEqual(run(['math.pow(exponent=2, base=close)','math.pow(close, exponent=2)','math.sum(length=2, source=close)','math.sum(close, length=2)']),
  [[1,4,9,16,25],[1,4,9,16,25],[null,3,5,7,9],[null,3,5,7,9]]);
});
test('unary math functions bind documented number, angle, degree or radian parameters',()=>{
 const cases=[
  ['math.abs(number=-close)','math.abs(-close)'],
  ['math.sqrt(number=close)','math.sqrt(close)'],
  ['math.ceil(number=close/2)','math.ceil(close/2)'],
  ['math.exp(number=close)','math.exp(close)'],
  ['math.sign(number=-close)','math.sign(-close)'],
  ['math.cos(angle=close)','math.cos(close)'],
  ['math.sin(angle=close)','math.sin(close)'],
  ['math.tan(angle=close)','math.tan(close)'],
  ['math.acos(angle=close/5)','math.acos(close/5)'],
  ['math.asin(angle=close/5)','math.asin(close/5)'],
  ['math.atan(angle=close)','math.atan(close)'],
  ['math.toradians(degrees=close)','math.toradians(close)'],
  ['math.todegrees(radians=close)','math.todegrees(close)'],
 ];
 for(const [named,positional] of cases){
  const [a,b]=run([named,positional]);
  assert.ok(b.some(Number.isFinite),positional);
  assert.deepEqual(a,b,named);
 }
});
