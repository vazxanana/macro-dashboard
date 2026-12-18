'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=[1,2,3,4,5].map((x,i)=>({time:i*60,open:x,high:x,low:x,close:x}));
const script=body=>'//@version=6\nindicator("Array edits")\n'+body;
test('concat returns the first ID, preserves the second array, and reverse mutates through aliases',()=>{
 const r=MS.run('pine',script('a = array.from(1,2)\nb = array.from(3,4)\nc = a.concat(b)\narray.reverse(c)\nplot(a.first())\nplot(c.last())\nplot(b.first())'),bars);
 assert.deepEqual(r.plots.map(p=>p.v[0]),[4,1,3]);
});
test('concat with itself copies exactly the original elements and respects size limits',()=>{
 const r=MS.run('pine',script('a = array.from(10,20)\narray.concat(a,a)\nplot(a.size())\nplot(a.get(2))\nplot(a.get(3))'),bars);
 assert.deepEqual(r.plots.map(p=>p.v[0]),[4,10,20]);
 assert.throws(()=>MS.run('pine',script('a = array.new_float(5001,1)\na.concat(a)\nplot(a.size())'),bars),/Array size limit exceeded/);
});
test('provisional reverse and concat roll back both size and ordering before the confirmed update',()=>{
 const input=bars.slice(0,4).concat({time:240,open:5,high:8,low:4,close:4});
 const realtimeTicks=[{open:5,high:8,low:5,close:8,confirmed:false},{open:5,high:8,low:4,close:4,confirmed:true}];
 const r=MS.run('pine',script('var a = array.from(1,2)\nif close > 6\n    a.reverse()\n    a.concat(array.from(3))\nplot(a.first())\nplot(a.size())'),input,{baseSec:60,realtimeTicks});
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[[2,3],[1,2]]);
});
