'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:8},(_,i)=>({time:i*60,open:100+i,high:101+i,low:99+i,close:100+i}));
function run(body,side='long'){
 const code='//@version=6\nstrategy("Allowed direction",pyramiding=2)\nstrategy.risk.allow_entry_in(value=strategy.direction.'+side+')\n'+body+'\nplot(strategy.position_size)';
 return MS.run('pine',code,bars,{baseSec:60,scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'});
}
test('long-only entries ignore flat shorts and convert opposing entries into next-tick market closes',()=>{
 const r=run('if bar_index==0\n    strategy.entry("Flat short",strategy.short,qty=3)\nif bar_index==1\n    strategy.entry("A",strategy.long,qty=2)\nif bar_index==2\n    strategy.entry("B",strategy.long,qty=3)\nif bar_index==3\n    strategy.entry("Close not reverse",strategy.short,qty=1,stop=1)');
 assert.deepEqual(r.plots[0].v,[0,0,2,5,0,0,0,0]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.i,t.j,t.entry,t.exit]),[['A',2,2,4,102,104],['B',3,3,4,103,104]]);
});
test('short-only restriction is symmetric and does not apply to strategy.order',()=>{
 const r=run('if bar_index==0\n    strategy.entry("Flat long",strategy.long)\nif bar_index==1\n    strategy.entry("S",strategy.short,qty=2)\nif bar_index==2\n    strategy.entry("Exit S",strategy.long,qty=9)\nif bar_index==4\n    strategy.order("Net order",strategy.long,qty=4)','short');
 assert.deepEqual(r.plots[0].v,[0,0,-2,0,0,4,4,4]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.dir]),[['S',2,-1],['Net order',4,1]]);
});
test('all preserves automatic reversal, and a converted pending close remains cancellable by its ID',()=>{
 const body='if bar_index==0\n    strategy.entry("L",strategy.long,qty=2)\nif bar_index==2\n    strategy.entry("Opposite",strategy.short,qty=3)';
 assert.deepEqual(run(body,'all').plots[0].v,[0,2,2,-3,-3,-3,-3,-3]);
 assert.deepEqual(run(body+'\n    strategy.cancel("Opposite")').plots[0].v,[0,2,2,2,2,2,2,2]);
 assert.throws(()=>run(body,'unknown'),/allow_entry_in/);
});
function conditionalRisk(rule,body) {
 const code='//@version=6\nstrategy("Static direction")\n'+rule+'\n'+body+'\nplot(strategy.position_size)';
 return MS.run('pine',code,bars,{baseSec:60,scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'});
}
test('a constant long-only risk command applies before its conditional statement is reached',()=>{
 const r=conditionalRisk('if bar_index>=3\n    strategy.risk.allow_entry_in(value=strategy.direction.long)','if bar_index==0\n    strategy.entry("Blocked short",strategy.short)\nif bar_index==1\n    strategy.entry("Allowed long",strategy.long)\nif bar_index==2\n    strategy.entry("Close not reverse",strategy.short)');
 assert.deepEqual(r.plots[0].v,[0,0,1,0,0,0,0,0]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j]),[['Allowed long',2,3]]);
});
test('an unreached conditional static rule still restricts entry but not strategy.order',()=>{
 const rule='if bar_index>100\n    strategy.risk.allow_entry_in(strategy.direction.short)';
 const r=conditionalRisk(rule,'if bar_index==0\n    strategy.entry("Blocked long",strategy.long)\nif bar_index==1\n    strategy.order("Ordinary order",strategy.long)');
 assert.deepEqual(r.plots[0].v,[0,0,1,1,1,1,1,1]);
});
test('agreeing static rules in branches do not change an already-active direction',()=>{
 const rule='if bar_index>3\n    strategy.risk.allow_entry_in(strategy.direction.long)\nelse if bar_index==1\n    strategy.risk.allow_entry_in(value=strategy.direction.long)';
 const r=conditionalRisk(rule,'if bar_index==0\n    strategy.entry("Blocked short",strategy.short)');
 assert.deepEqual(r.plots[0].v,Array(8).fill(0));
});
test('a rule using an alias still follows its existing runtime path',()=>{
 const rule='direction=strategy.direction.long\nstrategy.risk.allow_entry_in(direction)';
 const r=conditionalRisk(rule,'if bar_index==0\n    strategy.entry("Blocked short",strategy.short)');
 assert.deepEqual(r.plots[0].v,Array(8).fill(0));
});
