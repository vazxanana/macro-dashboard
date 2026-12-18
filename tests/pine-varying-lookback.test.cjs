'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const prices=[22,17,5,11,13,16,19];
const bars=prices.map((x,i)=>({time:i*60,open:x,high:x,low:x,close:x}));
const script=body=>'//@version=6\nindicator("Dynamic windows")\nlength = bar_index == 4 or bar_index == 6 ? 4 : 1\n'+body;
test('highest and lowest re-expand using earlier observations',()=>{
 const r=MS.run('pine',script('plot(ta.highest(close,length))\nplot(ta.lowest(close,length))'),bars);
 assert.deepEqual(r.plots.map(p=>p.v),[[22,17,5,11,17,16,19],[22,17,5,11,5,16,11]]);
});
test('change, momentum and ROC reach the exact earlier observation after expanding',()=>{
 const r=MS.run('pine',script('plot(ta.change(close,length))\nplot(ta.mom(close,length))\nplot(ta.roc(close,length))'),bars);
 const values=[null,-5,-12,6,-9,3,14];
 assert.deepEqual(r.plots[0].v,values);
 assert.deepEqual(r.plots[1].v,values);
 assert.deepEqual(r.plots[2].v,values.map((v,i)=>v===null?null:100*v/prices[i-(i===4||i===6?4:1)]));
});
test('the dynamic lag counts na as a chronological bar rather than skipping it',()=>{
 const r=MS.run('pine',script('plot(ta.change(bar_index == 2 ? na : close,length))'),bars);
 assert.deepEqual(r.plots[0].v,[null,-5,null,null,-9,3,null]);
});
