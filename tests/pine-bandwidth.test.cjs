'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=[2,4,50,6,40,8].map((c,i)=>({time:1700000000+60*i,open:c,high:c+1,low:c-1,close:c}));
const closeTo=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-12,`${actual} differs from ${expected}`);
for(const version of [5,6]){
 test(`Pine v${version} Bollinger bands and width share the latest non-na samples`,()=>{
  const text=`//@version=${version}
indicator("BBW")
s = bar_index == 2 or bar_index == 4 ? na : close
[mid,hi,lo] = ta.bb(series=s,length=2,mult=2)
plot(mid)
plot(hi)
plot(lo)
plot(ta.bbw(series=s,length=2,mult=2))
plot(ta.bbw(close - 3, 2, 2))`;
  const [basis,upper,lower,width,zero]=MS.run('pine',text,B).plots.map(p=>p.v);
  assert.deepEqual(basis,[null,3,3,5,5,7]);
  assert.deepEqual(upper,[null,5,5,7,7,9]);
  assert.deepEqual(lower,[null,1,1,3,3,5]);
  assert.equal(width[0],null);
  for(let i=1;i<B.length;i++)closeTo(width[i],4/basis[i]);
  assert.equal(zero[1],null);
 });
}
