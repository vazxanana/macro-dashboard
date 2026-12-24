'use strict';
// Which of a script's alerts are new, and what they say (assets/cp-script-alerts.js, 24 Dec 2026).
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../assets/cp-script-alerts.js'),H=require('../assets/astraea-htf.js'),M=require('../assets/ms-script.js');
const B=Array.from({length:40},(_,i)=>({time:1700000000-1700000000%3600+i*3600,open:100+i,high:103+i,low:98+i,close:101+i,volume:10})),last=B[39],SEC=3600;
const run=code=>{const r=H.runScript('//@version=6\n'+code,B,M,SEC,{},{scriptFirst:true,market:'xau',mintick:.01});return {defs:r.alertDefs,any:/\balert\(/.test(code),events:r.historicalAlerts,orders:r.strategy||null,plots:r.plots};};
const open={now:last.time+60,ticker:'XAUUSD',interval:'1H'},shut={...open,now:last.time+SEC};

test('a script lists its alerts, also the ones that have not come true',()=>{
  const a=run('indicator("x")\nalertcondition(close<0,"Never","n")\nalertcondition(close>0,"Up")\nalert("hi")\nplot(close)');
  assert.deepEqual(A.choices(a).map(x=>x.w),['c:Never','c:Up',A.ANY]);assert.deepEqual(A.choices(null),[]);
});
test('a condition waits for the candle to close; its message is filled in from that candle',()=>{
  const a=run('indicator("x")\nplot(close*2,"Twice")\nalertcondition(true,"Up","{{ticker}} {{interval}} {{close}} {{plot_0}} {{plot(\\"Twice\\")}} {{other}}")'.replace(/\\"/g,"'"));
  assert.deepEqual(A.events('c:Up',a,B,SEC,open).map(e=>e.t),[B[38].time]);const L=A.events('c:Up',a,B,SEC,shut);assert.equal(L.length,2);assert.equal(L[1].text,'XAUUSD 1H 140 280 280 {{other}}');
  assert.deepEqual(A.events('c:Never',a,B,SEC,shut),[]);
});
test('alert() follows its own frequency, and is said once',()=>{
  const a=run('indicator("x")\nalert("a "+str.tostring(close))\nalert("b",alert.freq_once_per_bar_close)\nplot(close)'),L=A.events(A.ANY,a,B,SEC,open);
  assert.deepEqual(L.map(e=>e.text),['a 139','b','a 140']);const one=A.fresh(L,[]);assert.equal(one.add.length,3);
  // the text of the same alert may change inside the candle: it is still the same alert
  const again=A.fresh(L.map(e=>({...e,text:'other'})),one.seen);assert.equal(again.add.length,0);
});
test('orders: an entry at the open of the forming candle is said, an order at its moving close waits',()=>{
  const src=x=>`strategy("x"${x})\nif bar_index==38\n    strategy.entry("L",strategy.long)\nplot(close)`;
  assert.deepEqual(A.events(A.ORD,run(src('')),B,SEC,open).map(e=>e.text),['Buy at 139 (L)']);
  const late=run(src(',process_orders_on_close=true').replace('38','39'));assert.deepEqual(A.events(A.ORD,late,B,SEC,open),[]);assert.equal(A.events(A.ORD,late,B,SEC,shut).length,1);
});
test('what is stored is cleaned',()=>{
  const q={s:'a',k:'xau',tf:'1h',w:A.ANY};assert.deepEqual(A.clean([q,q,{s:1},null,{...q,extra:1,k:'nas100'}]),[q,{...q,k:'nas100'}]);assert.equal(A.clean('x').length,0);
  assert.equal(A.clean(Array.from({length:60},(_,i)=>({...q,s:'s'+i}))).length,A.MAX);
});
