'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100}));
function run(lines,opts={}){
 return MS.run('pine','//@version=6\nstrategy("Size cap",pyramiding=4)\nstrategy.risk.max_position_size(5)\n'+lines+'\nplot(strategy.position_size)',bars,{baseSec:60,scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc',...opts});
}
test('position cap clips additions at fill time and suppresses entries with no remaining headroom',()=>{
 const r=run('if bar_index==0\n    strategy.entry("A",strategy.long,qty=3)\n    strategy.entry("B",strategy.long,qty=3)\nif bar_index==2\n    strategy.entry("C",strategy.long,qty=3)');
 assert.deepEqual(r.plots[0].v,[0,5,5,5,5,5,5]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty]),[['A',3],['B',2]]);
});
test('reversals cap the resulting position, while strategy.order is not capped',()=>{
 const r=run('if bar_index==0\n    strategy.entry("A",strategy.long,qty=8)\nif bar_index==2\n    strategy.entry("R",strategy.short,qty=8)\nif bar_index==4\n    strategy.order("O",strategy.short,qty=2)');
 assert.deepEqual(r.plots[0].v,[0,5,5,-5,-5,-7,-7]);
});
test('a clipped order respects the verified quantity increment and skips sub-increment headroom',()=>{
 const r=run('if bar_index==0\n    strategy.entry("A",strategy.long,qty=9)\nif bar_index==2\n    strategy.entry("B",strategy.long,qty=3)',{quantityStep:2});
 assert.deepEqual(r.plots[0].v,[0,4,4,4,4,4,4]);
});
