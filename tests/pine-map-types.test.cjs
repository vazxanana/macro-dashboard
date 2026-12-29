'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script');
const bars=Array.from({length:5},(_,i)=>({time:i*60,open:12,high:13,low:10,close:11}));
for(const version of [5,6])for(const openScripts of [false,true]){
 const run=body=>MS.run('pine','//@version='+version+'\nindicator("Typed maps")\n'+body+'\nplot(close)',bars,{openScripts,baseSec:60});
 const suffix=' v'+version+' editor='+openScripts;
 const first=body=>run(body).plots.slice(0,-1).map(p=>p.v[0]);
 test('map keys and primitive values enforce their own types'+suffix,()=>{
  const init='m=map.new<string,int>()\n';
  for(const op of ['m.put(1,2)','m.put("a",1.5)','m.put("a",true)','m.get(false)','m.remove(1)','m.contains(0)','n=m.copy()\nn.put("b","bad")'])
   assert.throws(()=>run(init+op),/map (key|value).*type/i,op);
  assert.deepEqual(first('m=map.new<float,float>()\nm.put(1,2)\nplot(m.get(1.0))'),[2]);
 });
 test('map templates reject reference keys and missing types'+suffix,()=>{
  for(const type of ['int','int,float,bool','line,float','box,int','chart.point,string'])
   assert.throws(()=>run('m=map.new<'+type+'>()'),/map.*type/i,type);
 });
 test('map copies and merges keep both primitive types'+suffix,()=>{
  for(const type of ['string,int','int,float'])
   assert.throws(()=>run('m=map.new<string,float>()\nc=m.copy()\nc.put_all(map.new<'+type+'>())'),/map.*types/i);
  const defs='selectMap(map<string,int> x) => 1\nselectMap(map<string,float> x) => 2\n';
  assert.deepEqual(first(defs+'plot(selectMap(map.new<string,float>()))\nplot(selectMap(map.new<string,int>()))'),[2,1]);
 });
 test('map bool defaults and implicit numeric casts'+suffix,()=>{
  const init='m=map.new<bool,bool>()\n';
  const missing=version===6?1:0;
  assert.deepEqual(first(init+'plot(m.get(false)==false?1:0)\nplot(m.put(true,true)==false?1:0)\nplot(m.remove(false)==false?1:0)\nplot(m.put(true,false)?1:0)'),[missing,missing,missing,1]);
  if(version===5)assert.deepEqual(first(init+'m.put(0,3)\nplot(m.get(false)?1:0)'),[1]);
  else for(const op of ['m.put(0,true)','m.put(true,1)','m.put(true,na)'])assert.throws(()=>run(init+op),/map.*bool/i,op);
 });
 test('map displaced object and shallow copy keep reference identity'+suffix,()=>{
  const src='type Point\n    float x\nm=map.new<string,Point>()\na=Point.new(1)\nm.put("a",a)\nc=m.copy()\nold=m.put("a",Point.new(3))\nold.x:=8\nb=c.get("a")\nd=m.get("a")\nplot(a.x)\nplot(b.x)\nplot(d.x)';
  assert.deepEqual(first(src),[8,8,3]);
 });
}
