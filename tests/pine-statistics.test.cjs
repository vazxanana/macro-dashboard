'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:8},(_,i)=>({time:1700006400+60*i,open:100+i,high:102+i,low:99+i,close:101+i}));
test('variance, sample standard deviation, missing data range, correlation, and variable lookback',()=>{
 const source='//@version=6\nindicator("Statistics")\ns = bar_index % 2 == 0 ? close : na\nplot(ta.variance(close,3))\nplot(ta.stdev(close,3,false))\nplot(ta.range(s,3))\nplot(ta.correlation(close,-close,3))\nplot(ta.correlation(close,1,3))\nplot(ta.variance(close,bar_index < 4 ? 2 : 4))';
 const p=MS.run('pine',source,B).plots.map(x=>x.v),expected=[[null,null,...Array(6).fill(2/3)],[null,null,...Array(6).fill(1)],[null,null,null,null,4,4,4,4],[null,null,...Array(6).fill(-1)],Array(8).fill(null),[null,0.25,0.25,0.25,1.25,1.25,1.25,1.25]];
 assert.deepEqual(p,expected);
 assert.deepEqual(MS.run('pine',source,B.slice(0,5)).plots.map(x=>x.v),expected.map(x=>x.slice(0,5)));
});
test('bounded history wraps without losing latest valid values',()=>{
 const candles=Array.from({length:5010},(_,i)=>({time:1700006400+60*i,open:100+i,high:102+i,low:99+i,close:101+i}));
 const p=MS.run('pine','indicator("Range")\nplot(ta.range(close,3))',candles).plots[0].v;
 assert.equal(p[5000],2);assert.equal(p[5009],2);
});
