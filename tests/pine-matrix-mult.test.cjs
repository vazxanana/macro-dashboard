'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=[1,2,3,4,5].map((x,i)=>({time:i*60,open:x,high:x,low:x,close:x}));
const run=(body,rows=bars,options={})=>MS.run('pine','//@version=6\nindicator("Matrix product")\n'+body,rows,{baseSec:60,...options});
const first=r=>r.plots.map(p=>p.v[0]);
const setup=`a = matrix.new<float>(2,3,0)
a.set(0,0,1.0)
a.set(0,1,2.0)
a.set(0,2,3.0)
a.set(1,0,4.0)
a.set(1,1,5.0)
a.set(1,2,6.0)
`;
test('matrix.mult takes rectangular dot products using left rows and right columns',()=>{
 const script=setup+`b = matrix.new<float>(3,2,0)
b.set(0,0,7.0)
b.set(0,1,8.0)
b.set(1,0,9.0)
b.set(1,1,10.0)
b.set(2,0,11.0)
b.set(2,1,12.0)
c = matrix.mult(id2=b,id1=a)
plot(c.rows())
plot(c.columns())
plot(c.get(0,0))
plot(c.get(0,1))
plot(c.get(1,0))
plot(c.get(1,1))
plot(a.get(1,2))
plot(b.get(2,1))`;
 assert.deepEqual(first(run(script)),[2,2,58,64,139,154,6,12]);
});
test('matrix methods return a fresh array for vector products and a fresh matrix for scalar products',()=>{
 const script=setup+`w = array.from(2.0,-1.0,0.5)
r = a.mult(w)
m = a.mult(id2=2.5)
plot(r.size())
plot(r.get(0))
plot(r.get(1))
plot(m.rows())
plot(m.columns())
plot(m.get(1,2))
r.set(1,999)
m.set(1,2,999)
plot(w.get(1))
plot(a.get(1,2))`;
 assert.deepEqual(first(run(script)),[2,1.5,6,2,3,15,-1,6]);
});
test('missing operands propagate within affected dot products, without mutating sources',()=>{
 const script=setup+`a.set(0,1,na)
b=matrix.new<float>(3,2,1.0)
b.set(2,1,na)
r=a.mult(b)
s=a.mult(2.0)
plot(r.get(0,0))
plot(r.get(1,0))
plot(r.get(1,1))
plot(s.get(0,1))
plot(s.get(1,1))`;
 assert.deepEqual(first(run(script)),[null,15,null,null,10]);
});
test('invalid dimensions, types, extra parameters and excessive result sizes fail',()=>{
 const expect=(body,regex)=>assert.throws(()=>run(setup+body+'\nplot(1)'),regex);
 expect('r=a.mult(array.from(2.0,3.0))',/vector length/);
 expect('r=a.mult(matrix.new<float>(2,3,1.0))',/must match/);
 expect('r=a.mult(matrix.new<float>(0,0,0.0))',/nonempty/);
 expect('r=a.mult(array.from("a","b","c"))',/Numeric matrix and vector/);
 expect('r=a.mult("foo")',/numeric matrix, vector or scalar/);
 expect('r=a.mult()',/numeric matrix, vector or scalar/);
 expect('r=a.mult(2.0,2.0)',/Invalid or duplicate/);
 expect('r=matrix.mult(a,2.0,id2=4.0)',/Invalid or duplicate/);
 expect('large=matrix.new<float>(4000,1,1.0)\nb=matrix.new<float>(1,3,1.0)\nr=large.mult(b)',/result exceeds collection size/);
});
test('matrix products observe realtime source mutations without persisting them across rollback',()=>{
 const feed=bars.slice(0,4).concat({time:240,open:5,high:8,low:4,close:4});
 const ticks=[{open:5,high:8,low:5,close:8,confirmed:false},{open:5,high:8,low:4,close:4,confirmed:true}];
 const script=`var a=matrix.new<float>(1,2,2.0)
if close>6
    a.set(0,0,9.0)
r=a.mult(array.from(2.0,3.0))
plot(r.get(0))`;
 assert.deepEqual(run(script,feed,{realtimeTicks:ticks}).realtimeTrace.map(t=>t.values),[[24],[10]]);
});
test('large valid dimensions are charged to the runtime budget',()=>{
 const script=`a=matrix.new<float>(100,100,1.0)
b=matrix.new<float>(100,100,2.0)
x=a.mult(b)
y=b.mult(a)
plot(x.get(0,0)+y.get(0,0))`;
 assert.throws(()=>run(script),/script takes too long/i);
});
