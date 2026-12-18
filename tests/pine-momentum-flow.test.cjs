'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const prices=[10,12,11,11,13,9,10],volumes=[2,3,4,5,6,7,8];
const bars=prices.map((x,i)=>({time:i*60,open:x,high:x,low:x,close:x,volume:volumes[i]}));
const run=(body,input=bars,options={})=>MS.run('pine','//@version=6\nindicator("Momentum and flow")\n'+body,input,{baseSec:60,...options});
const check=(actual,expected)=>{assert.equal(actual.length,expected.length);expected.forEach((v,i)=>{if(v===null)assert.equal(actual[i],null);else{assert.equal(typeof actual[i],'number');assert.ok(Math.abs(actual[i]-v)<1e-10,[i,actual[i],v].join(':'));}});};
test('CMO divides net momentum by total absolute movement, counting unchanged bars as zero',()=>{
 check(run('plot(ta.cmo(source=close,length=2))').plots[0].v,[null,null,100/3,-100,100,-100/3,-60]);
 assert.ok(run('plot(ta.cmo(10,2))').plots[0].v.every(x=>x===null));
});
test('MFI weights positive and negative changes by source price times actual volume',()=>{
 check(run('plot(ta.mfi(close,2))').plots[0].v,[null,null,45,0,100,7800/141,8000/143]);
 assert.ok(run('plot(ta.mfi(close,2))',bars.map(({volume,...b})=>b)).plots[0].v.every(x=>x===null));
});
test('MFI and CMO rollback provisional changes before their confirmed calculation',()=>{
 const input=bars.slice(0,6).concat({time:360,open:10,high:12,low:10,close:10,volume:8});
 const realtimeTicks=[{open:10,high:12,low:10,close:12,volume:8,confirmed:false},{open:10,high:12,low:10,close:10,volume:8,confirmed:true}];
 const r=run('plot(ta.mfi(close,2))\nplot(ta.cmo(close,2))',input,{realtimeTicks});
 check(r.realtimeTrace[0].values,[9600/159,-100/7]);
 check(r.realtimeTrace[1].values,[8000/143,-60]);
});
