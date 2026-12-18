'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const candles=[1,2,3,4,5].map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p}));
const run=(body,bars=candles,opts={})=>MS.run('pine','//@version=6\nindicator("Collection utilities")\n'+body,bars,{baseSec:60,...opts});
const first=r=>r.plots.map(p=>p.v[0]);
test('array.lastindexof finds the last matching occurrence, not the first',()=>{
 assert.deepEqual(first(run('a = array.from(3, 5, 3)\nplot(a.lastindexof(3))\nplot(array.lastindexof(a, 9))')),[2,-1]);
});
test('map.copy gives independent key order and value replacement',()=>{
 assert.deepEqual(first(run('m = map.new<string, float>()\nm.put("a",1)\nm.put("b",2)\nk = map.copy(m)\nk.put("a",9)\nk.put("c",7)\nplot(m.get("a"))\nplot(k.get("a"))\nplot(m.size())\nplot(k.size())')),[1,9,2,3]);
});
test('map.put_all overwrites destination duplicates, preserves order and leaves source unchanged',()=>{
 assert.deepEqual(first(run('m = map.new<string, float>()\nn = map.new<string, float>()\nm.put("a",1)\nm.put("b",2)\nn.put("b",9)\nn.put("c",7)\nmap.put_all(m,n)\nv = m.values()\nplot(v.get(0))\nplot(v.get(1))\nplot(v.get(2))\nplot(n.size())')),[1,9,7,2]);
});
test('map merges restore original value and key order on realtime rollback',()=>{
 const feed=candles.slice(0,4).concat({time:240,open:5,high:8,low:4,close:4});
 const ticks=[{open:5,high:8,low:5,close:8,confirmed:false},{open:5,high:8,low:4,close:4,confirmed:true}];
 const r=run('var m = map.new<string,float>()\nif barstate.isfirst\n    m.put("a",1)\nif close > 6\n    n = map.new<string,float>()\n    n.put("a",7)\n    n.put("b",9)\n    m.put_all(n)\nplot(m.get("a"))\nplot(m.size())',feed,{realtimeTicks:ticks});
 assert.deepEqual(r.realtimeTrace.map(t=>t.values), [[7,2],[1,1]]);
});
const board='m = matrix.new<float>(2,3,0)\nm.set(0,1,7)\nm.set(1,0,9)\nm.set(1,2,12)\n';
test('row and column extraction return independent arrays preserving both axes',()=>{
 assert.deepEqual(first(run(board+'r = m.row(1)\nc = matrix.col(m, 1)\nr.set(0,20)\nplot(r.size())\nplot(c.size())\nplot(m.get(1,0))\nplot(c.first())\nplot(r.last())')),[3,2,9,7,12]);
 assert.throws(()=>run(board+'c = m.col(3)\nplot(c.size())'),/Collection index or size out of bounds/);
});
test('matrix.transpose swaps rectangular dimensions and preserves each coordinate',()=>{
 assert.deepEqual(first(run(board+'t = matrix.transpose(m)\nplot(t.rows())\nplot(t.columns())\nplot(t.get(2,1))\nplot(t.get(0,1))\nplot(t.get(1,0))')),[3,2,12,9,7]);
});
test('matrix.trace sums the main diagonal only and rejects rectangular input',()=>{
 assert.deepEqual(first(run('m = matrix.new<float>(2,2,7)\nm.set(1,1,4)\nm.set(0,1,100)\nplot(matrix.trace(m))')),[11]);
 assert.throws(()=>run(board+'plot(matrix.trace(m))'),/square matrix/);
});
test('matrix.sum accepts a rectangular matrix or scalar, without altering inputs',()=>{
 assert.deepEqual(first(run(board+'n = matrix.new<float>(2,3,4)\na = matrix.sum(id1=m,id2=n)\nb = m.sum(2)\nplot(a.get(1,2))\nplot(b.get(0,1))\nplot(m.get(0,1))')), [16,9,7]);
 assert.throws(()=>run(board+'n = matrix.new<float>(3,2,4)\na = matrix.sum(m,n)\nplot(a.get(0,0))'),/dimensions must match/);
});
test('matrix.diff preserves operand order and propagates missing cells',()=>{
 assert.deepEqual(first(run(board+'n = matrix.new<float>(2,3,4)\nn.set(0,1,na)\na = matrix.diff(m,n)\nb = m.diff(8)\nplot(a.get(0,0))\nplot(a.get(0,1))\nplot(a.get(1,0))\nplot(b.get(1,2))')), [-4,null,5,4]);
});
test('Williams %R follows the rolling high/low range and does not divide by zero',()=>{
 const bars=[[8,10,6,9],[9,12,8,11],[11,12,10,10],[10,10,10,10],[10,10,10,10]].map(([open,high,low,close],i)=>({time:i*60,open,high,low,close}));
 assert.deepEqual(run('plot(ta.wpr(length=2))',bars).plots[0].v,[null,-100/6,-50,-100,null]);
});
