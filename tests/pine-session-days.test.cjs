'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const friday=Date.UTC(2026,0,9,10)/1000;
const bar=(time,i)=>({time,open:100+i,high:101+i,low:99+i,close:100+i});
const week=Array.from({length:7},(_,i)=>bar(friday+i*86400,i));
function evalTimes(openScripts,v,sessions,rows=week){
 const code=['//@version='+v,(v<5?'study':'indicator')+'("Masks")',
  ...sessions.flatMap(s=>['time','time_close'].map(f=>'plot('+f+'("60","'+s+'"))'))].join('\n');
 return MS.run('pine',code,rows,{baseSec:1800,openScripts,timezone:'UTC'}).plots.map(p=>p.v);
}
for(const open of [false,true]){
 for(const v of [4,5,6]){
  test('default days and explicit weekend override v'+v+' editor='+open,()=>{
   const p=evalTimes(open,v,['1000-1100','1000-1100:17','24x7','0000-0000:1234567']);
   for(const [i,b] of week.entries()){
    const weekend=i===1||i===2;
    const pair=[b.time*1000,(b.time+3600)*1000],empty=[null,null];
    assert.deepEqual(p.map(s=>s[i]),[...(v<5&&weekend?empty:pair),...(weekend?pair:empty),...pair,...pair]);
   }
  });
  test('split sessions restart after the break v'+v+' editor='+open,()=>{
   const data=Array.from({length:9},(_,i)=>bar(friday+(i-1)*1800,i));
   const p=evalTimes(open,v,['1000-1130,1200-1330:6'],data);
   const times=a=>a.map(m=>m===null?null:(friday+m*60)*1000);
   assert.deepEqual(p,[times([null,0,0,60,null,120,120,180,null]),times([null,60,60,90,null,180,180,210,null])]);
  });
 }
 test('weekday-only form equals explicit midnight range editor='+open,()=>{
  const p=evalTimes(open,6,[':23456','0000-0000:23456']);
  assert.deepEqual(p.slice(0,2),p.slice(2));
  assert.deepEqual(p[0].map(Number.isFinite),[true,false,false,true,true,true,true]);
 });
 test('weekend entry changes with v5 default trading days editor='+open,()=>{
  for(const v of [4,5,6]){
   const src=['//@version='+v,'strategy("Weekend")','if bar_index==1 and not na(time("60","1000-1100"))','    strategy.entry("E",strategy.long,qty=3)','if bar_index==3','    strategy.close_all()','plot(close)'].join('\n');
   const r=MS.run('pine',src,week,{baseSec:1800,openScripts:open,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1});
   assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.pnl]),v<5?[]:[[2,4,3,6]]);
  }
 });
}
test('strict mode rejects invalid masks and ranges',()=>{
 for(const s of [':0',':8','1000-1100:28','1000-1100,,1200-1300','1260-1300'])assert.throws(()=>evalTimes(false,6,[s]),/session/i);
});
