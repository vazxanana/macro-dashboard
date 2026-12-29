'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const start=Date.UTC(2026,0,14,9)/1000;
const bars=Array.from({length:10},(_,i)=>({time:start+(i-1)*1800,open:100+i,high:101+i,low:99+i,close:100+i}));
function run(openScripts,v,lines,input=bars){
 const src=['//@version='+v,'indicator("Session clock")',...lines.map(x=>'plot('+x+')')].join('\n');
 return MS.run('pine',src,input,{baseSec:1800,openScripts,timezone:'UTC'}).plots.map(p=>p.v.map(t=>t==null?null:(t/1000-start)/60));
}
for(const open of [false,true]){
 for(const v of [5,6]){
  test('empty session preserves supplied chart ends v'+v+' editor='+open,()=>{
   const data=bars.map((b,i)=>i===5?{...b,end:b.time+600}:b);
   const p=run(open,v,['time_close','time_close("","")','time_close("30","","UTC")'],data);
   assert.equal(p[0][5],130);
   assert.deepEqual(p[1],p[0]);assert.deepEqual(p[2],p[0]);
  });
  test('third positional integer offsets the chart bar v'+v+' editor='+open,()=>{
   const p=run(open,v,['time_close("60","0900-1130",1)','time_close("60","0900-1130","UTC",1)','time_close("60","0900-1130",bars_back=1)']);
   for(const series of p)assert.deepEqual(series,[null,null,60,60,120,120,150,null,null,null]);
  });
 }
 test('custom session combines chart and timeframe offsets editor='+open,()=>{
  const p=run(open,6,['time("60","0900-1130",1,1)','time("60","0900-1130","UTC",1,1)',
    'time_close("60","0900-1130",bars_back=1,timeframe_bars_back=-1)']);
  assert.deepEqual(p[0],[null,null,null,null,0,0,60,null,null,null]);
  assert.deepEqual(p[1],p[0]);
  assert.deepEqual(p[2],[null,null,120,120,150,150,null,null,null,null]);
 });
 test('lower interval offsets respect a clipped final slot editor='+open,()=>{
  const p=run(open,6,['time_close("15","0900-1110","UTC",0,-1)','time("15","0900-1110","UTC",0,1)','time_close("15","0900-1110")']);
  assert.deepEqual(p[0],[null,30,60,90,120,null,null,null,null,null]);
  assert.deepEqual(p[1],[null,null,15,45,75,105,null,null,null,null]);
  assert.equal(p[2][5],130);
 });
}
for(const open of [false,true]){
 test('overnight range uses the exchange clock across midnight editor='+open,()=>{
  const p=run(open,6,['time("60","2300-0130:4","America/Anchorage",0,1)','time_close("60","2300-0130:4","America/Anchorage",0,-1)']);
  assert.deepEqual(p[0],[null,-60,-60,0,null,null,null,null,null,null]);
  assert.deepEqual(p[1],[60,90,90,null,null,null,null,null,null,null]);
 });
 test('positional offset bounds editor='+open,()=>{
  assert.throws(()=>run(open,6,['time("60","0900-1130",1.5)']),/bars_back/);
  assert.throws(()=>run(open,6,['time_close("60","0900-1130",0,5001)']),/timeframe_bars_back/);
  assert.throws(()=>run(open,6,['time_close("60","0900-1130","UTC",0,-501)']),/timeframe_bars_back/);
 });
}
