'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*300,open:11,high:15,low:10,close:12}));
for(const version of [5,6])for(const openScripts of [false,true]){
 const tag=' v'+version+' editor='+openScripts;
 const run=(source,rows=[])=>P.run('pine','//@version='+version+'\nindicator("Standard scores")\n'+source,bars,{baseSec:300,scriptFirst:true,openScripts,security:{rows:{'self:60':rows}}}).plots.map(p=>p.v);
 const first=src=>run(src).map(a=>a[0]);
 test('empty and entirely missing arrays produce independent empty scores'+tag,()=>{
  for(const size of [0,3])assert.deepEqual(first('a=array.new_float('+size+')\nb=array.standardize(a)\narray.push(b,4.0)\nplot(array.size(a))\nplot(array.size(b))\nplot(array.sum(a))\nplot(array.stdev(a))'),[size,1,null,null]);
 });
 test('mixed samples use finite values and preserve positions'+tag,()=>{
  assert.deepEqual(first('a=array.from(2.0,float(na),6.0)\nb=array.standardize(a)\nplot(array.get(b,0))\nplot(array.get(b,1))\nplot(array.get(b,2))\nplot(array.sum(a))\nplot(array.variance(a))'),[-1,null,1,8,4]);
  assert.throws(()=>first('a=array.from("one","two")\nb=array.standardize(a)\nplot(array.size(b))'),/Numeric array/);
 });
 test('translation does not change standard scores'+tag,()=>{
  for(const magnitude of ['1.0e-200','1.0e200','1.0e308'])assert.deepEqual(first('a=array.from(-'+magnitude+','+magnitude+')\nb=array.standardize(a)\nplot(array.get(b,0))\nplot(array.get(b,1))'),[-1,1]);
  for(const offset of [0,9007199254740992])assert.deepEqual(first('a=array.from('+offset+'.0,'+(offset+2)+'.0)\nb=array.standardize(a)\nplot(array.get(b,0))\nplot(array.get(b,1))'),[-1,1]);
 });
 if(openScripts)test('sparse intrabar method keeps missing samples distinct from constant ones'+tag,()=>{
  const rows=[0,60,300,360,600,660].map((time,i)=>({...bars[0],time,close:[12,12,10,14,12,12][i]}));
  const result=run('a=request.security_lower_tf("","1",time<300000?float(na):close)\nb=a.standardize()\nplot(a.size())\nplot(b.size())\nplot(a.stdev())',rows);
  assert.deepEqual(result,[[2,2,2,0,0,0],[0,2,2,0,0,0],[null,2,0,null,null,null]]);
 });
}
