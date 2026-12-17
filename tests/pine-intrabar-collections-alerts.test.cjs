'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),HTF=require('../assets/astraea-htf.js'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:300*i,open:100,high:200,low:90,close:100}));
const X=Array.from({length:30},(_,i)=>({time:60*i,open:100+i,high:102+i,low:99+i,close:101+i}));
test('lower timeframe arrays preserve order, gaps and isolation between calls',()=>{
 const code='//@version=6\nindicator("Intrabars")\na=request.security_lower_tf(syminfo.tickerid,"1",close)\nb=request.security_lower_tf(syminfo.tickerid,"1",close)\na.push(0)\nplot(b.size())\nplot(b.sum())\nplot(a.size())';
 const rows=X.filter(x=>x.time<600||x.time>=900),p=HTF.prepare(code,B,MS,300,{'self:60':rows});
 assert.deepEqual(HTF.requirements(code,300),[{symbol:'self',sec:60}]);
 assert.deepEqual(MS.run('pine',p.source,B,{externalSeries:p.externalSeries}).plots.map(x=>x.v),[[5,5,0,5,5,5],[515,540,null,590,615,640],[6,6,1,6,6,6]]);
});
test('matrix iteration and built-in collection methods work with loop results',()=>{
 const code='//@version=6\nindicator("Matrix")\nm=matrix.new<float>(2,3,2)\nm.set(1,1,5)\ns=0.0\nfor row in m\n    s += row.sum()\nvar int k = for j=1 to 3\n    j\nplot(s)\nplot(k)';
 assert.deepEqual(MS.run('pine',code,B).plots.map(x=>x.v),[Array(6).fill(15),Array(6).fill(3)]);
});
test('historical alert events are recorded without triggering live delivery',()=>{
 const code='//@version=6\nindicator("Alerts")\nif bar_index % 2 == 0\n    alert("signal",alert.freq_once_per_bar_close)\nalertcondition(bar_index == 1,"Condition","check")\nplot(close)';
 const r=MS.run('pine',code,B);assert.deepEqual(r.historicalAlerts.map(x=>[x.bar,x.message]),[[0,'signal'],[1,'check'],[2,'signal'],[4,'signal']]);
});
