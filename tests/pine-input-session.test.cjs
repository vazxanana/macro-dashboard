'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script'),H=require('../assets/astraea-htf'),C=require('../assets/cp-core');
const bars=Array.from({length:8},(_,i)=>({time:Date.UTC(2026,0,9+i,10)/1000,open:100+i,high:101+i,low:99+i,close:100+i}));
function run(open,v,decl,inputs={}){
 const src=['//@version='+v,'strategy("Window")',decl,'activeNow=not na(time("60",hours))','plot(activeNow?1:0)',
 'if activeNow and bar_index==1','    strategy.entry("Weekend",strategy.long,qty=2)','if bar_index==4','    strategy.close_all()'].join('\n');
 const opts={inputs,market:'btcusd',baseSec:3600,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1};
 return open?H.runScript(src,bars,MS,3600,{},opts):MS.run('pine',src,bars,opts);
}
for(const open of [false,true]){
 for(const v of [5,6]){
  test('editing session hours keeps the script day mask v'+v+' editor='+open,()=>{
   const decl='hours=input.session(defval="0900-1000:23456",title="Window")';
   const initial=run(open,v,decl);
   assert.deepEqual(initial.plots[0].v,Array(8).fill(0));
   const q=initial.inputs[0],parts=C.sesParts(q.def);
   assert.equal(C.fieldOf(q,q.def),'times');
   for(const Window of ['1000-1100',C.sesJoin('10','11',parts.days)]){
    const r=run(open,v,decl,{Window});
    assert.deepEqual(r.plots[0].v,[1,0,0,1,1,1,1,1]);
    assert.deepEqual(r.strategy.trades,[]);
   }
  });
  test('independent day input can enable weekend trades v'+v+' editor='+open,()=>{
   const decl='slot=input.session("0900-1000","Window")\ndays=input.string("23456","Days")\nhours=slot+":"+days';
   const r=run(open,v,decl,{Window:'1000-1100',Days:'17'});
   assert.deepEqual(r.plots[0].v,[0,1,1,0,0,0,0,0]);
   assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.pnl]),[[2,5,2,6]]);
  });
 }
 test('validate session defaults even with a valid override editor='+open,()=>{
  for(const s of ['0960-1100','0900-1200:9','noon'])assert.throws(()=>run(open,6,'hours=input.session("'+s+'","Window")',{Window:'1000-1100'}),/session.*line 3/i);
 });
 test('invalid session overrides and unselected choices editor='+open,()=>{
  assert.throws(()=>run(open,6,'hours=input.session("0900-1100","Window")',{Window:'0999-1100'}),/session.*line 3/i);
  assert.throws(()=>run(open,6,'hours=input.session("0900-1100","Window",options=["0900-1100","1000-2560"])'),/session.*line 3/i);
 });
}
for(const open of [false,true])test('session list selections use the complete choice editor='+open,()=>{
 const decl='hours=input.session("0900-1000:23456","Window",options=["0900-1000:23456","1000-1100","1000-1100:17"])';
 const all=run(open,6,decl,{Window:'1000-1100'});
 assert.equal(C.fieldOf(all.inputs[0],all.inputs[0].def),'list');
 assert.deepEqual(all.plots[0].v,Array(8).fill(1));
 assert.deepEqual(run(open,6,decl,{Window:'1000-1100:17'}).plots[0].v,[0,1,1,0,0,0,0,0]);
 assert.deepEqual(run(open,6,decl,{Window:'1100-1200'}).plots[0].v,Array(8).fill(0));
 assert.throws(()=>run(open,6,'hours=input.session("1000-1100","Window",options=["1100-1200"])'),/choices.*default/);
});
