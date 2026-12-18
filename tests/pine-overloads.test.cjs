'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:102+i,low:99+i,close:101.5+i}));
test('typed overloads select distinct signatures, including named and default arguments',()=>{
 const code='//@version=6\nindicator("Overloads")\nf(int x)=>x+1\nf(float x)=>x*2\nf(string x,int n=3)=>str.length(x)+n\nplot(f(1))\nplot(f(close))\nplot(f("abc",n=4))';
 assert.deepEqual(MS.run('pine',code,B).plots.map(p=>p.v),[Array(6).fill(2),B.map(b=>b.close*2),Array(6).fill(7)]);
});
test('custom receiver overloads and version-pinned exported overloads are isolated',()=>{
 const code='//@version=6\nindicator("Methods")\nimport Owner/Overloads/1 as lib\ntype Obj\n    int value=5\nmethod add(Obj self,int x)=>self.value+x\nmethod add(Obj self,string x)=>self.value+str.length(x)\nvar o=Obj.new()\nplot(o.add(2))\nplot(o.add("abc"))\nplot(lib.f(close))\nplot(lib.f(1))';
 const librarySources={'Owner/Overloads/1':'library("Overloads")\nexport f(int x)=>x+10\nexport f(float x)=>x*3'};
 assert.deepEqual(MS.run('pine',code,B,{librarySources}).plots.map(p=>p.v),[Array(6).fill(7),Array(6).fill(8),B.map(b=>b.close*3),Array(6).fill(11)]);
});
test('ambiguous, duplicate and changing runtime overloads fail explicitly',()=>{
 assert.throws(()=>MS.run('pine','indicator("x")\nf(int x)=>x\nf(float x)=>x\nplot(f(na))',B),/Ambiguous overload/);
 assert.throws(()=>MS.run('pine','indicator("x")\nf(int x)=>x\nf(int y)=>y+1\nplot(f(1))',B),/Duplicate overload signature/);
 assert.throws(()=>MS.run('pine','indicator("x")\nf(int x)=>x\nf(float x)=>x\nplot(f(bar_index==0?1:1.5))',B),/Overload resolution changed/);
});

test('highest and lowest accept named length with implicit high and low',()=>{
 const source=[
  '//@version=6','indicator("Named extremes")',
  'plot(ta.highest(length=3))','plot(ta.lowest(length=3))',
  'plot(ta.highest(length=3, source=close))','plot(ta.lowest(close, length=3))',
 ].join('\n');
 const output=MS.run('pine',source,B).plots.map(p=>p.v);
 assert.deepEqual(output,[
  [null,null,104,105,106,107],[null,null,99,100,101,102],
  [null,null,103.5,104.5,105.5,106.5],[null,null,101.5,102.5,103.5,104.5],
 ]);
});
test('pivots distinguish an explicit named source from the high/low defaults',()=>{
 // Distinct turns in high, low, and close make the chosen overload observable.
 const hi=[15,21,18,30,20,19],lo=[9,8,7,9,5,8],cl=[10,20,16,15,12,17];
 const bars=hi.map((high,i)=>({time:i*60,open:cl[i],high,low:lo[i],close:cl[i]}));
 const source=[
  '//@version=6','indicator("Pivot overloads")',
  'plot(ta.pivothigh(leftbars=1, rightbars=1))',
  'plot(ta.pivothigh(source=close, rightbars=1, leftbars=1))',
  'plot(ta.pivotlow(1, rightbars=1))',
  'plot(ta.pivotlow(close, 1, rightbars=1))',
  'plot(ta.pivotlow(close, leftbars=1, rightbars=1))',
 ].join('\n');
 assert.deepEqual(MS.run('pine',source,bars).plots.map(p=>p.v),[
  [null,null,21,null,30,null],[null,null,20,null,null,null],
  [null,null,null,7,null,5],[null,null,null,null,null,12],[null,null,null,null,null,12],
 ]);
});

test('extrema and pivots reject ambiguous or mistyped named arguments',()=>{
 for(const expression of [
  'ta.highest(source=close)',
  'ta.highest(4, source=close)',
  'ta.lowest(4, minimum=4)',
  'ta.pivothigh(1, leftbars=1)',
  'ta.pivotlow(1, rightbars=1, source=close)',
 ])assert.throws(()=>MS.run('pine','//@version=6\nindicator("invalid")\nplot('+expression+')',B),/Invalid arguments for ta/);
});
