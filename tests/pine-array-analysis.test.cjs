'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const candles=[1,2,3,4,5].map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p}));
const run=(body,bars=candles,opts={})=>MS.run('pine','//@version=6\nindicator("Array analysis")\n'+body,bars,{baseSec:60,...opts});
const first=r=>r.plots.map(p=>p.v[0]);
test('array.abs transforms signed samples without changing source or missing positions',()=>{
 assert.deepEqual(first(run('a = array.from(-9, na, 2)\nb = array.abs(a)\nplot(a.get(0))\nplot(b.get(0))\nplot(b.get(1))\nplot(b.get(2))')),[-9,9,null,2]);
});
test('array.median uses finite samples, returns na for empty input, and leaves original order intact',()=>{
 assert.deepEqual(first(run('a = array.from(12, na, 4, 10, 2)\nplot(array.median(a))\nplot(a.get(0))\nplot(array.median(array.new_float(0)))')), [7,12,null]);
});
test('array.mode resolves a frequency tie to the smallest sample and skips na',()=>{
 assert.deepEqual(first(run('a = array.from(12, na, 4, 12, 4)\nplot(a.mode())\nplot(array.mode(array.new_float(3)))')), [4,null]);
});
test('array.range covers the distance between finite extremes without substituting zeros',()=>{
 assert.deepEqual(first(run('a = array.from(-12, na, 4, 6)\nplot(array.range(a))\nplot(array.range(array.new_float(3)))')), [18,null]);
});
test('array.sort changes the referenced array and sorts numerically ascending or descending',()=>{
 assert.deepEqual(first(run('a = array.from(12, 4, -10, 6)\nb = a\narray.sort(a)\nlo = b.first()\narray.sort(a, order.descending)\nplot(lo)\nplot(b.first())\nplot(b.last())')), [-10,12,-10]);
});
test('array.sort_indices returns stable indices independent of the original array',()=>{
 assert.deepEqual(first(run('a = array.from(12, 4, 12, 6)\ni = array.sort_indices(a, order.descending)\nplot(i.get(0))\nplot(i.get(1))\nplot(i.get(2))\nplot(i.get(3))\nplot(a.get(1))')), [0,2,3,1,4]);
});
test('ordinary array sorting rolls back before the close of the realtime bar',()=>{
 const feed=candles.slice(0,4).concat({time:240,open:5,high:8,low:4,close:4});
 const ticks=[{open:5,high:8,low:5,close:8,confirmed:false},{open:5,high:8,low:4,close:4,confirmed:true}];
 const r=run('var a = array.from(3, 1, 2)\nif close > 6\n    a.sort()\nplot(a.first())',feed,{realtimeTicks:ticks});
 assert.deepEqual(r.realtimeTrace.map(t=>t.values), [[1],[3]]);
});
test('numeric sort uses the documented na placement in each direction',()=>{
 assert.deepEqual(first(run('a = array.from(3, na, 1)\na.sort()\nz = a.last()\na.sort(order.descending)\nplot(z)\nplot(a.first())\nplot(a.last())')), [null,null,1]);
});
test('array.fill honors named exclusive end bounds without altering adjacent slots',()=>{
 assert.deepEqual(first(run('a = array.from(3, 5, 7, 9)\na.fill(value=44, index_from=1, index_to=3)\nplot(a.get(0))\nplot(a.get(1))\nplot(a.get(2))\nplot(a.get(3))')), [3,44,44,9]);
 assert.throws(()=>run('a = array.from(5)\na.fill(1,0,2)\nplot(a.first())'), /Collection index or size out of bounds/);
});
