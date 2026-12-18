'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script.js');
const bars=Array.from({length:16},(_,i)=>({time:1704067200+i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
const run=(body,version=6)=>P.run('pine','//@version='+version+'\nindicator("Array ranks")\n'+body,bars,{baseSec:60});
const orig='arr = array.from(5.0,2.0,2.0,7.0,na)\n';
test('array.min/max use mutable nth ranks, including ties and gaps without reorganizing the input',()=>{
 const body=orig+`nth = bar_index % 5
plot(array.min(id=arr,nth=nth))
plot(arr.max(nth=nth))
plot(arr.get(0))
plot(arr.get(3))`;
 for(const v of [5,6]){
  const [min,max,first,end]=run(body,v).plots.map(p=>p.v);
  assert.deepEqual(min.slice(0,10),[2,2,5,7,7,2,2,5,7,7]);
  assert.deepEqual(max.slice(0,10),[7,5,2,2,2,7,5,2,2,2]);
  assert.ok(first.every(x=>x===5));
  assert.ok(end.every(x=>x===7));
 }
});
test('array ranks default to 0 for omitted and na rank; all-missing/empty arrays return na',()=>{
 const body=orig+`plot(arr.min())
plot(arr.max(na))
missing = array.new_float(2)
empty = array.new_float()
plot(missing.max(1))
plot(empty.min())`;
 assert.deepEqual(run(body).plots.map(x=>x.v[0]),[2,7,null,null]);
});
test('array rank bounds do not accept negative index syntax or a rank outside the source array',()=>{
 for(const nth of [-1,5,1.5]){
   assert.throws(()=>run(orig+'plot(arr.min('+nth+'))'),/Collection index or size out of bounds/);
   assert.throws(()=>run(orig+'plot(array.max(arr,'+nth+'))'),/Collection index or size out of bounds/);
 }
});
