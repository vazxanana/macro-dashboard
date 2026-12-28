'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:101+i,low:99+i,close:100+i,volume:2}));
const run=(body,v=6,opts={})=>MS.run('pine','//@version='+v+'\nstrategy("Bindings")\n'+body,bars,{baseSec:60,...opts});
// https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#cannot-repeat-parameters
for(const [param,call] of [
 ['color','plot(close,"P",color.red,color=color.blue)'],
 ['length','plot(ta.sma(close,2,length=3))'],
 ['exponent','plot(math.pow(2,3,exponent=4))'],
 ['index','plot(array.get(array.from(1,2),0,index=1))'],
 ['timeframe','plot(request.security(syminfo.tickerid,"5",close,timeframe="15"))'],
 ['qty','strategy.entry("L",strategy.long,2,qty=3)'],
 ['qty_percent','strategy.exit("X","L",na,25,qty_percent=50,limit=105)'],
 ['stop','strategy.exit("X","L",1,na,na,na,na,95,stop=90)'],
 ['immediately','strategy.close("L","flat",1,na,"",true,immediately=false)']
])test('v6 rejects a positional and named '+param+' even on an inactive branch',()=>{
 for(const openScripts of [false,true])assert.throws(()=>run('if false\n    '+call+'\nplot(close)',6,{openScripts}),e=>e.message.includes('Duplicate argument '+param)&&e.message.includes('line 4'),call);
});
test('v5 keeps the positional plot color and ignores a second binding',()=>{
 assert.deepEqual(run('plot(close,"P",color.red,color=color.blue)',5).plots,run('plot(close,"P",color.red)',5).plots);
});
test('different positional and named slots remain independent, including overloads',()=>{
 assert.deepEqual(run('plot(ta.sma(close,length=2))\nplot(math.pow(2,exponent=3))\nplot(ta.highest(2))').plots.map(p=>p.v[5]),[104.5,8,106]);
});
