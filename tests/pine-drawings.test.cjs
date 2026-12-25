'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
test('line getters, setters and extrapolation operate on persistent references',()=>{
 const src='//@version=6\nindicator("Lines")\nvar line l=line.new(0,100,1,101)\nl.set_xy2(bar_index+1,102+bar_index)\nplot(l.get_y2())\nplot(line.get_price(l,bar_index))';
 const r=MS.run('pine',src,B);assert.deepEqual(r.plots[0].v,[102,103,104,105,106,107]);assert.equal(r.drawings.length,1);assert.equal(r.drawings[0].x2,6);assert.equal(r.plots[1].v[5],100+35/6);
});
test('labels and boxes support mutation, deletion, copy and drawings-only indicators',()=>{
 const src='//@version=6\nindicator("Objects",max_labels_count=2)\nlabel.new(bar_index,close,"label")\nvar box b=box.new(0,110,1,90)\nb.set_right(bar_index+1)\nif barstate.islast\n    box c=box.copy(b)\n    c.delete()';
 const r=MS.run('pine',src,B);assert.equal(r.drawings.filter(d=>d.drawing==='label').length,2);assert.equal(r.drawings.find(d=>d.drawing==='box').right,6);
});
test('drawing limits and coordinates are checked; unsupported operations fail explicitly',()=>{
 assert.throws(()=>MS.run('pine','indicator("x")\nline.new(bar_index+501,close,bar_index,close)',B),/out of range/);
 assert.throws(()=>MS.run('pine','indicator("x")\nvar l=line.new(0,100,1,101)\nline.unknown(l)\nplot(close)',B),/Unsupported drawing operation/);
});
test('a drawing width of 0, na or more than 10 runs: hidden, default and capped (24 Dec 2026)',()=>{
 const src='//@version=6\nindicator("Widths")\nif barstate.islast\n    box.new(0,110,1,90,border_width=0)\n    line.new(0,100,1,101,width=0)\n    line.new(0,100,1,101,width=na)\n    line.new(0,100,1,101,width=25)\n    line l=line.new(0,100,1,101)\n    line.set_width(l,0)\n    box b=box.new(0,110,1,90)\n    box.set_border_width(b,0)\nplot(close)';
 const r=MS.run('pine',src,B);
 assert.deepEqual(r.drawings.filter(d=>d.drawing==='line').map(d=>d.width),[0,1,10,0]);assert.deepEqual(r.drawings.filter(d=>d.drawing==='box').map(d=>d.width),[0,0]);
 assert.throws(()=>MS.run('pine','indicator("x")\nline.new(0,100,1,101,width="a")\nplot(close)',B),/width must be a number/);
});
