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
