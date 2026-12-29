'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:380},(_,i)=>({time:i*60,open:i+1,high:i+1,low:i+1,close:i+1}));
for(const version of [5,6])for(const openScripts of [false,true]){
 const tag=' v'+version+' editor='+openScripts;
 const run=(body,feed=bars)=>P.run('pine','//@version='+version+'\nindicator("Fractional windows")\n'+body,feed,{baseSec:60,scriptFirst:true,openScripts}).plots.map(p=>p.v);
 test('rolling percentile windows cross the history buffer boundary'+tag,()=>{
  const feed=Array.from({length:5020},(_,i)=>({...bars[0],time:i*60,open:i,high:i,low:i,close:i}));
  const [values]=run('len=bar_index==5019?5000:2\nplot(ta.percentile_nearest_rank(close,len,64.4))',feed);
  assert.deepEqual(values.slice(-2),[5018,3239]);
 });
 test('fractional nearest ranks remain exact on both sides of a boundary'+tag,()=>{
  const results=run('var a=array.new_float(0)\na.push(close)\nplot(a.percentile_nearest_rank(64.4))\nplot(ta.percentile_nearest_rank(close,250,64.4))\nplot(ta.percentile_nearest_rank(close,250,64.400001))\nplot(ta.percentile_nearest_rank(close,250,64.399999))\nplot(a.percentile_nearest_rank(8.8))');
  assert.deepEqual(results.slice(0,4).map(p=>p[249]),[161,161,162,161]);
  assert.deepEqual(results[0],bars.map((_,i)=>Math.ceil((i+1)*644/1000)));
  assert.deepEqual(results[4],bars.map((_,i)=>Math.ceil((i+1)*88/1000)));
 });
 test('shrinking then expanding percentile windows retain history'+tag,()=>{
  const [values]=run('len=bar_index%2==0?3:250\nplot(ta.percentile_nearest_rank(close,len,64.4))');
  assert.deepEqual(values,bars.map((_,i)=>{const n=i%2===0?3:250;return i+1<n?null:i+1-n+Math.ceil(n*644/1000);}));
 });
 test('invalid window diagnostics and recovery'+tag,()=>{
  for(const name of ['percentile_nearest_rank','percentile_linear_interpolation','median','mode']){
   const code='len=bar_index==2?-1:bar_index==3?0:3\nplot(ta.'+name+'(close,len'+(name.startsWith('percentile')?',50':'')+'))';
   if(!openScripts)assert.throws(()=>run(code),/Indicator length/);
   else assert.deepEqual(run(code)[0].slice(0,6),[null,null,null,null,name==='mode'?3:4,name==='mode'?4:5]);
  }
 });
}
