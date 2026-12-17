'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:i*60,open:100+i*4,high:102+i*4,low:99+i*4,close:101+i*4}));
test('true range handles missing previous close explicitly without changing ATR seed',()=>{
 const p=MS.run('pine','//@version=6\nindicator("TR")\nplot(ta.tr)\nplot(ta.tr(false))\nplot(ta.tr(true))\nplot(ta.atr(2))',B).plots.map(x=>x.v);
 assert.deepEqual(p[0],[null,5,5,5,5,5]);assert.deepEqual(p[1],p[0]);assert.deepEqual(p[2],[3,5,5,5,5,5]);assert.deepEqual(p[3],[null,4,4.5,4.75,4.875,4.9375]);
});
test('math.sum skips missing observations and historical last-confirmed state is explicit',()=>{
 const p=MS.run('pine','//@version=6\nindicator("Sum")\ns = bar_index % 2 == 0 ? close : na\nplot(math.sum(s,2))\nplot(barstate.islastconfirmedhistory ? 1 : 0)',B).plots.map(x=>x.v);
 assert.deepEqual(p[0],[null,null,210,210,226,226]);assert.deepEqual(p[1],[0,0,0,0,0,1]);
});
