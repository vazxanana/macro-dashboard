'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:100},(_,i)=>({time:i*60,open:i+1,high:i+1,low:i+1,close:i+1}));
for(const version of [5,6])for(const openScripts of [false,true]){
 const tag=' v'+version+' editor='+openScripts;
 const run=body=>P.run('pine','//@version='+version+'\nindicator("Quantiles")\n'+body,bars,{baseSec:60,scriptFirst:true,openScripts}).plots.map(p=>p.v);
 test('integer rank boundaries select the exact member'+tag,()=>{
  const [values,series]=run('var a=array.new_float(0)\narray.push(a,close)\nplot(array.percentile_nearest_rank(id=a,percentage=14))\nplot(ta.percentile_nearest_rank(close,50,14))');
  assert.equal(values[49],series[49]);
  assert.deepEqual(values,bars.map((_,i)=>Math.ceil((i+1)*14/100)));
 });
 test('interpolation avoids overflow with opposite signs'+tag,()=>{
  const [mid,lo,hi]=run('a=array.from(-1.0e308,1.0e308)\nplot(a.percentile_linear_interpolation(50))\nplot(array.percentile_linear_interpolation(id=a,percentage=0))\nplot(a.percentile_linear_interpolation(100))');
  assert.deepEqual([mid[0],lo[0],hi[0]],[0,-1e308,1e308]);
 });
 test('nearest rank and linear interpolation ignore missing samples without mutating input'+tag,()=>{
  const result=run('a=array.from(1.0,2.0,3.0,4.0,float(na))\nplot(a.percentile_nearest_rank(25))\nplot(a.percentile_linear_interpolation(25))\nplot(a.size())\nplot(a.get(4))\nplot(array.percentile_nearest_rank(array.new_float(0),100))');
  assert.deepEqual(result.map(p=>p[0]),[1,1.5,5,null,null]);
 });
 test('reject invalid percentile arguments'+tag,()=>{
  for(const name of ['percentile_nearest_rank','percentile_linear_interpolation'])for(const pct of ['-1','101','"50"'])
   assert.throws(()=>run('a=array.from(1.0,2.0)\nplot(array.'+name+'(a,'+pct+'))'),/Percentile.*line 4/);
 });
}
for(const v of [5,6])test('nearest rank boundary gates a next-open trade v'+v,()=>{
 const src='//@version='+v+'\nstrategy("Boundary")\nvar a=array.new_float(0)\narray.push(a,close)\nif a.size()==50 and a.percentile_nearest_rank(14)==7\n    strategy.entry("L",strategy.long,qty=2)\nif bar_index==54\n    strategy.close("L")';
 const r=P.run('pine',src,bars,{baseSec:60,openScripts:true,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,quantityStep:1,mintick:.01});
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.qty,t.pnl]),[[50,55,51,56,2,10]]);
});
