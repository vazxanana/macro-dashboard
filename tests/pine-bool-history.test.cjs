'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:8},(_,i)=>({time:1704067200+i*60,open:100,high:100,low:100,close:100}));
const run=(version,body)=>MS.run('pine','//@version='+version+'\nindicator("Boolean history")\n'+body,bars).plots.map(p=>p.v.slice(0,4));
test('v6 missing Boolean history starts false for variable, bar state and expression',()=>{
 assert.deepEqual(run(6,'bool first = bar_index == 0\nplot(first[1])\nplot(barstate.isfirst[1])\nplot((close == open)[1])\nplot(close[1])'),[
   [0,1,0,0], [0,1,0,0], [0,1,1,1], [null,100,100,100]
 ]);
});
test('v6 history of a bool function parameter is false until it has committed history',()=>{
 assert.deepEqual(run(6,'prev(bool ok) => ok[1]\nplot(prev(barstate.isfirst))'),[[0,1,0,0]]);
});
test('v5 keeps the third Boolean history state as na',()=>{
 assert.deepEqual(run(5,'bool first = bar_index == 0\nplot(first[1])\nplot(barstate.isfirst[1])\nplot((close == open)[1])\nplot(close[1])'),[
   [null,1,0,0], [null,1,0,0], [null,1,1,1], [null,100,100,100]
 ]);
});
