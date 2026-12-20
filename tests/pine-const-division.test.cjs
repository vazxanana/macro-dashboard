'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:9},(_,i)=>({time:1704067200+i*60,open:100,high:100,low:100,close:100}));
const expressions=['5/2','(-5)/2','5/-2','(5/2)/2','(7-2)/(1+1)','(3*2+1)/2','5/0','5.0/2','5e0/2','(5.0+0)/2','5/divisor','5/(bar_index+2)','int(5/2)'];
const run=v=>MS.run('pine','//@version='+v+'\nindicator("Constant division")\ndivisor=input.int(2)\n'+expressions.map(e=>'plot('+e+')').join('\n'),bars).plots.map(p=>p.v[0]);
test('v5 truncates only arithmetic whose operands are known constant integers',()=>assert.deepEqual(run(5),[2,-2,-2,1,2,3,null,2.5,2.5,2.5,2.5,2.5,2]));
test('v6 preserves fractions unless the result is explicitly cast',()=>assert.deepEqual(run(6),[2.5,-2.5,-2.5,1.25,2.5,3.5,null,2.5,2.5,2.5,2.5,2.5,2]));
