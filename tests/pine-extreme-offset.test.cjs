'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const prices=[22,17,5,11,13,16,19];
const bars=prices.map((x,i)=>({time:i*60,open:x,high:x+2,low:x-2,close:x}));
const script=body=>'//@version=6\nindicator("Extrema offsets")\n'+body;
test('highestbars and lowestbars report negative historical offsets and zero for the current bar',()=>{
 const r=MS.run('pine',script('plot(ta.highestbars(length=3))\nplot(ta.lowestbars(close,3))'),bars);
 assert.deepEqual(r.plots.map(p=>p.v),[[null,null,-2,-2,0,0,0],[null,null,0,-1,-2,-2,-2]]);
});
test('extreme offsets follow dynamic windows over the candles that have a value',()=>{
 const r=MS.run('pine',script('n = bar_index == 4 ? 4 : 1\nplot(ta.highestbars(bar_index == 2 ? na : close,n))\nplot(ta.lowestbars(bar_index == 2 ? na : close,n))'),bars);
 assert.deepEqual(r.plots.map(p=>p.v),[[0,0,-1,0,-4,0,0],[0,0,-1,0,-1,0,0]]);
});
test('the most recent matching extreme wins a tie',()=>{
 const same=bars.map(x=>({...x,close:10}));
 const r=MS.run('pine',script('plot(ta.highestbars(close,3))\nplot(ta.lowestbars(source=close,length=3))'),same);
 assert.deepEqual(r.plots.map(p=>p.v),Array.from({length:2},()=>[null,null,0,0,0,0,0]));
});
