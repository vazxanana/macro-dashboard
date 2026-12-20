'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[1.25,2.38,3.75,4.12,5.51].map((p,i)=>({time:1704067200+i*60,open:p,high:p,low:p,close:p}));
const run=(version,body,options={})=>MS.run('pine','//@version='+version+'\nindicator("Named rounding fixture")\n'+body,bars,{baseSec:60,...options});
const plots=r=>r.plots.map(p=>p.v);
// https://www.tradingview.com/pine-script-docs/faq/functions/#how-can-i-control-the-precision-of-values-used-in-my-calculations
test('Pine v5 and v6 round named, reordered and positional inputs equivalently',()=>{
 const script=['plot(math.round(precision=1,number=close))','plot(math.round(number=close[1],precision=1))',
  'plot(math.round(number=close))','plot(math.round(close,1))','plot(math.round(close,precision=1))'].join('\n');
 for(const version of [5,6])assert.deepEqual(plots(run(version,script)),[
  [1.3,2.4,3.8,4.1,5.5],[null,1.3,2.4,3.8,4.1],[1,2,4,4,6],[1.3,2.4,3.8,4.1,5.5],[1.3,2.4,3.8,4.1,5.5]
 ]);
});
test('Pine named tick rounding still requires known tick size and preserves na',()=>{
 const script=['plot(math.round_to_mintick(number=close))','plot(math.round_to_mintick(number=close[1]))',
  'plot(math.round_to_mintick(close))'].join('\n');
 assert.deepEqual(plots(run(6,script,{mintick:0.25})),[[1.25,2.5,3.75,4,5.5],[null,1.25,2.5,3.75,4],[1.25,2.5,3.75,4,5.5]]);
 assert.throws(()=>run(6,script),/Set verified minimum tick size/i);
});
