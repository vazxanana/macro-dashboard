'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*300,open:11,high:15,low:10,close:12}));
for(const version of [5,6])for(const openScripts of [false,true]){
 const tag=' v'+version+' editor='+openScripts;
 const run=(src,rows=[])=>P.run('pine','//@version='+version+'\nindicator("Ranks")\n'+src,bars,{baseSec:300,scriptFirst:true,openScripts,security:{rows:{'self:60':rows}}}).plots.map(p=>p.v);
 const first=src=>run(src).map(a=>a[0]);
 test('rank selects original index but compares only observed values'+tag,()=>{
  const src='a=array.from(float(na),3.0,1.0,float(na),2.0)\n';
  assert.deepEqual(first(src+'plot(array.percentrank(id=a,index=1))\nplot(a.percentrank(2))\nplot(a.percentrank(3))\nplot(a.percentrank(4))\nplot(a.size())'),[100,0,null,50,5]);
  assert.throws(()=>first('a=array.from("one","two")\nplot(a.percentrank(1))'),/Numeric array/);
 });
 test('mode ties, missing values and ranks on seeded samples'+tag,()=>{
  let seed=92;
  for(let trial=0;trial<12;trial++){
   const values=[-4,-4,7,7,null];
   for(let j=0;j<trial;j++)values.push(((seed=Math.imul(seed,1664525)+1013904223>>>0)%7)-3);
   const nums=values.filter(x=>x!=null).sort((a,b)=>a-b);
   const freq=x=>nums.filter(y=>y===x).length;
   const mode=nums.reduce((best,x)=>freq(x)>freq(best)?x:best);
   const code='a=array.from('+values.map(x=>x===null?'int(na)':x).join(',')+')\nplot(a.mode())\nplot(array.mode(id=a))\nplot(a.percentrank(1))';
   assert.deepEqual(first(code),[mode,mode,100*nums.lastIndexOf(-4)/(nums.length-1)]);
  }
  assert.deepEqual(first('a=array.new_float(4)\nplot(a.mode())\nplot(a.percentrank(0))'),[null,null]);
 });
 if(openScripts)test('sparse intrabar rank uses finite population'+tag,()=>{
  const rows=[0,60,120,180,300,360,420].map((time,i)=>({...bars[0],time,close:[12,15,13,14,12,10,10][i]}));
  assert.deepEqual(run('a=request.security_lower_tf("","1",close==12?float(na):close)\nplot(a.size()>1?a.percentrank(1):na)',rows),[[100,100,null,null,null,null]]);
 });
}
