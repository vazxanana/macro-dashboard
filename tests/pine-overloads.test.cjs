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
