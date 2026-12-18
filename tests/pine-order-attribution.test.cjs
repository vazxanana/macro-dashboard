'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:101,low:i===1?85:99,close:100}));
function run(src){return MS.run('pine','//@version=6\n'+src,bars,{baseSec:60,scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'});}
function closed(rule,qty=''){
 return run('strategy("Attribution",pyramiding=2'+rule+')\nif bar_index==0\n    strategy.entry("Old",strategy.long,qty=5)\nif bar_index==1\n    strategy.entry("New",strategy.long,qty=10)\nif bar_index==2\n    strategy.close("New"'+qty+')\nplot(strategy.position_size)').strategy.trades.filter(t=>t.why==='script').map(t=>[t.id,t.qty,t.j]);
}
test('default market close quantity comes from the requested ID but FIFO starts with the oldest trade',()=>{
 assert.deepEqual(closed(''),[['Old',5,3],['New',5,3]]);
 assert.deepEqual(closed(',close_entries_rule="FIFO"',',qty=2'),[['Old',2,3]]);
 assert.deepEqual(closed('',',qty_percent=50'),[['Old',5,3]]);
});
test('ANY targets the requested trade and caps a quantity exceeding it',()=>{
 assert.deepEqual(closed(',close_entries_rule="ANY"'),[['New',10,3]]);
 assert.deepEqual(closed(',close_entries_rule="ANY"',',qty=12'),[['New',10,3]]);
 assert.throws(()=>closed(',close_entries_rule="bad"'),/close_entries_rule/);
});
test('same-name OCA cancel and reduce groups remain independent',()=>{
 const r=run('strategy("OCA")\nif bar_index==0\n    strategy.order("CancelHigh",strategy.long,qty=1,limit=98,oca_name="G",oca_type=strategy.oca.cancel)\n    strategy.order("CancelLow",strategy.long,qty=1,limit=94,oca_name="G",oca_type=strategy.oca.cancel)\n    strategy.order("ReduceHigh",strategy.long,qty=2,limit=96,oca_name="G",oca_type=strategy.oca.reduce)\n    strategy.order("ReduceLow",strategy.long,qty=4,limit=92,oca_name="G",oca_type=strategy.oca.reduce)\nplot(strategy.position_size)');
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty]),[['CancelHigh',1],['ReduceHigh',2],['ReduceLow',2]]);
});
function bracket(rule,leg,executionModel){
 const candles=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:i>=3&&leg==='target'?112:101,low:i>=3&&leg==='stop'?88:99,close:100}));
 const src='//@version=6\nstrategy("Bracket",pyramiding=2,commission_type=strategy.commission.cash_per_order,commission_value=2'+rule+')\nif bar_index==0\n    strategy.entry("Old",strategy.long,qty=5)\nif bar_index==1\n    strategy.entry("New",strategy.long,qty=10)\nif bar_index==2\n    strategy.exit("Bracket","New",qty=8,limit=110,stop=90)\nplot(strategy.position_size)';
 return MS.run('pine',src,candles,{baseSec:60,scriptFirst:true,pointValue:1,executionModel}).strategy.trades;
}
test('a later lot triggers its bracket, but FIFO attributes the price fill oldest-first only once',()=>{
 for(const executionModel of ['tradingview-ohlc',undefined]){
  for(const [leg,price] of [['target',110],['stop',90]]){
   const trades=bracket('',leg,executionModel);
   assert.deepEqual(trades.map(t=>[t.id,t.qty,t.exit,t.exitId,t.why]),[['Old',5,price,'Bracket',leg],['New',3,price,'Bracket',leg],['New',7,100,null,'end']]);
   const bracketTrades=trades.slice(0,2);
   assert.ok(Math.abs(bracketTrades.reduce((n,t)=>n+t.fees,0)-(2+0.6+2))<1e-10);
  }
 }
});
test('ANY attributes a named price bracket only to its own trade',()=>{
 const trades=bracket(',close_entries_rule="ANY"','target','tradingview-ohlc');
 assert.deepEqual(trades.map(t=>[t.id,t.qty,t.why]),[['New',8,'target'],['Old',5,'end'],['New',2,'end']]);
});
test('a single FIFO market close pays a cash-per-order execution fee once across split trade rows',()=>{
 const r=run('strategy("Commission",pyramiding=2,commission_type=strategy.commission.cash_per_order,commission_value=2)\nif bar_index==0\n    strategy.entry("Old",strategy.long,qty=5)\nif bar_index==1\n    strategy.entry("New",strategy.long,qty=10)\nif bar_index==2\n    strategy.close("New")\nplot(strategy.position_size)');
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.fees,t.pnl]),[['Old',5,3,-3],['New',5,2,-2],['New',5,3,-3]]);
});
test('close_all charges one exit fee for multiple trades; per-contract fees are not prorated',()=>{
 for(const [type,fees] of [['cash_per_order',[2.5,3.5]],['cash_per_contract',[4,12]]]){
  const r=run('strategy("Close all",pyramiding=2,commission_type=strategy.commission.'+type+',commission_value=2)\nif bar_index==0\n    strategy.entry("A",strategy.long,qty=1)\nif bar_index==1\n    strategy.entry("B",strategy.long,qty=3)\nif bar_index==2\n    strategy.close_all()\nplot(strategy.position_size)');
  assert.deepEqual(r.strategy.trades.map(t=>t.fees),fees);
 }
});
