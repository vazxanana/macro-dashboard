'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=[1,2,3,4,5].map((x,i)=>({time:i*60,open:x,high:x,low:x,close:x}));
const run=(body,version=6,input=bars,options={})=>MS.run('pine','//@version='+version+'\nindicator("Negative indices")\n'+body,input,{baseSec:60,...options});
test('Pine v6 negative indices get, set, insert and remove at documented positions',()=>{
 const r=run('a = array.from(1,2,3,4,5)\nlast = a.get(-1)\nfirst = array.get(a,-a.size())\na.set(-2,10)\nremoved = array.remove(a,-5)\narray.insert(a,-1,20)\nplot(last)\nplot(first)\nplot(removed)\nplot(a.get(-2))\nplot(a.last())');
 assert.deepEqual(r.plots.map(p=>p.v[0]),[5,1,1,20,5]);
});
test('negative bounds, fractional indices and v5 rejection remain explicit',()=>{
 for(const expression of ['a.get(-4)','a.get(-1.5)','a.get(3)','a.remove(-4)','a.insert(-4,9)']){
  assert.throws(()=>run('a = array.from(1,2,3)\n'+expression+'\nplot(a.size())'),/Collection index or size out of bounds/);
 }
 for(const expression of ['a.get(-1)','a.set(-1,9)','a.remove(-1)','a.insert(-1,9)']){
  assert.throws(()=>run('a = array.from(1,2,3)\n'+expression+'\nplot(a.size())',5),/Collection index or size out of bounds/);
 }
});
test('negative mutations roll back before the confirmed update',()=>{
 const input=bars.slice(0,4).concat({time:240,open:5,high:8,low:4,close:4});
 const realtimeTicks=[{open:5,high:8,low:5,close:8,confirmed:false},{open:5,high:8,low:4,close:4,confirmed:true}];
 const r=run('var a = array.from(1,2,3)\nif close > 6\n    a.set(-1,8)\n    a.remove(-3)\n    a.insert(-1,7)\nplot(a.get(-1))\nplot(a.get(-2))\nplot(a.get(-3))',6,input,{realtimeTicks});
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[[8,7,2],[3,2,1]]);
});
