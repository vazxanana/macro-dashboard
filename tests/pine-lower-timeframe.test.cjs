'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),HTF=require('../assets/astraea-htf.js'),MS=require('../assets/ms-script.js');
const B=Array.from({length:8},(_,i)=>({time:300*i,open:100,high:200,low:90,close:100}));
const X=Array.from({length:45},(_,i)=>({time:60*i,open:100+i,high:102+i,low:99+i,close:101+i}));
const source='//@version=6\nindicator("Lower")\nplot(request.security(syminfo.tickerid,"1",close))';
test('lower arrays and scalar requests agree at shortened chart and source closes',()=>{
 const chart=B.map((b,i)=>i===1?{...b,end:450}:b);
 const code='//@version=6\nindicator("Short session")\nr=request.security_lower_tf(syminfo.tickerid,"1",close)\nplot(array.size(r))\nplot(array.sum(r))\nplot(request.security(syminfo.tickerid,"1",close))';
 for(const shortened of [false,true]){
  const rows=X.map((b,i)=>shortened&&i===7?{...b,end:450}:b);
  const ext={'self:60':rows};
  const p=HTF.prepare(code,chart,MS,300,ext);
  const strict=MS.run('pine',p.source,p.bars,{baseSec:300,externalSeries:p.externalSeries});
  const editor=HTF.runScript(code,chart,MS,300,ext,{market:'btcusd'});
  const expected=shortened?[3,321,108]:[2,213,107];
  for(const r of [editor,strict])assert.deepEqual(r.plots.map(p=>p.v[1]),expected);
 }
});
function run(bars,rows,code=source){const p=HTF.prepare(code,bars,MS,300,{'self:60':rows});return MS.run('pine',p.source,p.bars,{externalSeries:p.externalSeries}).plots[0].v;}
test('lower timeframe request.security takes the last completed intrabar in each chart bar',()=>{
 assert.deepEqual(HTF.requirements(source,300),[{symbol:'self',sec:60}]);
 assert.deepEqual(run(B,X),[105,110,115,120,125,130,135,140]);
 assert.deepEqual(run(B.slice(0,5),X),[105,110,115,120,125]);
 assert.throws(()=>HTF.prepare(source,B,MS,300),/Load comparison candles/);
});
test('lower timeframe missing chart window is not backfilled with stale or future data',()=>{
 const rows=X.filter(x=>x.time<600||x.time>=900);
 assert.deepEqual(run(B,rows),[105,110,null,120,125,130,135,140]);
 const partial=X.filter(x=>x.time!==240);
 assert.equal(run(B,partial)[0],104);
});
test('lower timeframe lookahead tuple remains explicitly unsupported',()=>{
 assert.throws(()=>HTF.prepare('indicator("x")\n[a,b]=request.security(syminfo.tickerid,"1",[close[1],open[1]],lookahead=barmerge.lookahead_on)\nplot(a)',B,MS,300,{'self:60':X}),/Lower-timeframe lookahead/);
});
