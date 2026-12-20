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
test('rolling studies immediately resize after shrinking or expanding their lookback',()=>{
 const studies=[
   n=>'ta.wma(close,'+n+')',
   n=>'ta.vwma(close,'+n+')',
   n=>'ta.stoch(close, high, low,'+n+')',
   n=>'ta.cci(close,'+n+')',
   n=>'ta.linreg(close,'+n+',0)',
   n=>'ta.rising(close,'+n+') ? 1 : 0',
   n=>'ta.falling(close,'+n+') ? 1 : 0',
 ];
 const candles=bars.map((b,i)=>({...b,high:b.high+2,low:b.low-2,volume:i+1}));
 const body=studies.flatMap(build=>['length','2','4'].map(n=>'plot('+build(n)+')')).join('\n');
 const source='//@version=6\nindicator("Rolling windows")\nlength = bar_index == 1 or bar_index == 5 ? 2 : 4\n'+body;
 const plots=MS.run('pine',source,candles).plots;
 for(let i=0;i<studies.length;i++){
   const [dynamic,short,long]=plots.slice(i*3,i*3+3).map(p=>p.v);
   assert.deepEqual(dynamic,dynamic.map((_,j)=>(j===1||j===5?short:long)[j]),studies[i]('length'));
 }
});
test('rolling lookbacks expand after long short windows and ring rollover',()=>{
 const count=5010;
 const candles=Array.from({length:count},(_,i)=>({time:i*60,open:i+1,high:i+1,low:i+1,close:i+1}));
 const source='//@version=6\nindicator("Rolling window rollover")\nlength = barstate.islast ? 5000 : 1\nplot(ta.wma(close,length))';
 const values=MS.run('pine',source,candles).plots[0].v;
 assert.equal(values[count-2],count-1);
 // The last 5,000 values are 11..5010; the weighted mean is 10+(2*5000+1)/3.
 assert.ok(Math.abs(values[count-1]-(10+10001/3))<1e-10);
});
