'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*300,open:11,high:15,low:10,close:12}));
const rows=[0,60,300,900].map(time=>({...bars[0],time}));
const overloads='pick(float x)=>[x,low,high]\npick(string x)=>[open,close]\npick(float x,float y,int z=1)=>[x,y,low,high]';
function run(v,defs,expr,width,feed){
 const names=['a','b','c','d'].slice(0,width);
 const src='//@version='+v+'\nindicator("Tuple feed")\n'+defs+'\n['+names+']=request.security_lower_tf("","1",'+expr+')\nplot('+names.map(n=>'array.size('+n+')').join('+')+')\nplot(array.sum(a))';
 return P.run('pine',src,bars,{baseSec:300,scriptFirst:true,openScripts:true,security:{rows:{'self:60':feed}}}).plots.map(p=>p.v);
}
for(const v of [5,6]){
 for(const [name,body] of [
  ['for','    for i=0 to 1\n        [close+i,low,high]'],
  ['for in','    for i in array.from(0,1)\n        [close+i,low,high]'],
  ['while','    i=0\n    while i<1\n        i+=1\n        [close+i,low,high]'],
  ['no iterations','    while false\n        [close,low,high]']
 ])test('lower tuple from '+name+' v'+v,()=>{
  const check=(w,feed)=>run(v,'pick()=>\n'+body,'pick()',w,feed);
  for(const feed of [[],rows]){
   assert.throws(()=>check(2,feed),/Tuple arity/);
   const [lengths,sums]=check(3,feed);
   assert.deepEqual(lengths,feed.length?[6,3,0,3,0,0]:bars.map(()=>0));
   if(feed.length)assert.equal(sums[0],name==='no iterations'?null:26);
  }
 });
 for(const [call,width] of [['pick(close)',3],['pick("x")',2],['pick(y=low,x=high)',4],['pick(open,close,1)',4]]){
  test('lower tuple from '+call+' v'+v,()=>{
   for(const feed of [[],rows]){
    assert.throws(()=>run(v,overloads,call,width===2?3:2,feed),/Tuple arity/);
    const [lengths]=run(v,overloads,call,width,feed);
    assert.deepEqual(lengths,feed.length?[2*width,width,0,width,0,0]:bars.map(()=>0));
   }
  });
 }
}
