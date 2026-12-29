'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:300*i,open:10,high:12,low:9,close:11}));
function run(version,expr,rows=[],tf='1',ignore=false){
 const code='//@version='+version+'\nstrategy("Sparse")\ntriple()=>[open,close,high]\npair()=>[open,close]\nwrapped()=>pair()\n'+
 (expr.startsWith('ta.macd')?'[a,b,c]':'[a,b]')+'=request.security_lower_tf("","'+tf+'",'+expr+',ignore_invalid_timeframe='+ignore+')\n'+
 (ignore?'plot(na(a) and na(b)?1:0)':'plot(na(a) or na(b)?-1:array.size(a)+array.size(b)'+(expr.startsWith('ta.macd')?'+array.size(c)':'')+')');
 return P.run('pine',code,bars,{baseSec:300,scriptFirst:true,openScripts:true,security:{rows:{'self:60':rows}}}).plots[0].v;
}
for(const v of [5,6]){
 for(const expr of ['[open,close]','pair()','wrapped()','ta.macd(close,2,3,2)'])test('empty intrabar tuple '+expr+' v'+v,()=>{
  assert.deepEqual(run(v,expr),Array(6).fill(0));
  const n=expr.startsWith('ta.macd')?3:2;
  assert.deepEqual(run(v,expr,[60,180,640].map(time=>({...bars[0],time}))),[2*n,0,n,0,0,0]);
 });
 test('higher interval rejected or missing tuple v'+v,()=>{
  assert.throws(()=>run(v,'pair()',[],'15'),/lower than or equal/);
  assert.deepEqual(run(v,'pair()',[],'15',true),Array(6).fill(1));
 });
}

for(const v of [5,6])for(const expr of ['close','ta.bb(close,3,2)','triple()']){
 test('reject incorrect lower tuple declaration '+expr+' v'+v,()=>{
  for(const rows of [[],[bars[0]]])assert.throws(()=>run(v,expr,rows),/Tuple arity|does not return several/);
 });
}
