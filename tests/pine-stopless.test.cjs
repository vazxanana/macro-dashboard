'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js'),ST=require('../assets/cp-strategy.js');
const B=Array.from({length:12},(_,i)=>({time:i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
const source='//@version=6\nstrategy("No stop",initial_capital=10000)\nif bar_index==0\n    strategy.entry("A",strategy.long,qty=2)\nif bar_index==3\n    strategy.close("A")\nplot(strategy.position_size)';
test('script-first stopless trades use real fills, not invented stops or R',()=>{
 const r=MS.run('pine',source,B,{scriptFirst:true,pointValue:1});const t=r.strategy.trades[0];assert.equal(t.stop,null);assert.equal(t.risk,null);assert.equal(t.entry,101);assert.equal(t.exit,104);assert.equal(t.pnl,6);
 const f=ST.fromScript(B,{rule:'signals'},r);assert.equal(f.trades.length,0);assert.equal(f.unratedTrades.length,1);assert.equal(f.executionCount,1);assert.equal(f.unratedTrades[0].R,null);assert.equal(f.unratedTrades[0].money,6);assert.ok(Math.abs(f.account.ret-.0006)<1e-10);
});
test('stopless account results require verified point value; manual risk behavior remains unchanged',()=>{
 const r=MS.run('pine',source,B,{scriptFirst:true});const f=ST.fromScript(B,{rule:'signals'},r);assert.equal(f.account,null);assert.equal(f.unratedTrades.length,1);assert.equal(f.unratedTrades[0].pnl,null);
 const manual=MS.run('pine',source,B,{stopK:0});assert.equal(manual.strategy.trades.length,0);assert.ok(manual.strategy.skipped>0);
});
test('mixed rated and unrated executions are included in account P/L without biasing R metrics',()=>{
 const code=source.replace('plot(strategy.position_size)','if bar_index==5\n    strategy.entry("B",strategy.long,qty=1)\n    strategy.exit("X","B",stop=100,limit=109)\nplot(strategy.position_size)');
 const q=MS.run('pine',code,B,{scriptFirst:true,pointValue:1}),f=ST.fromScript(B,{rule:'signals'},q);assert.equal(f.stats.n,1);assert.equal(f.unratedTrades.length,1);assert.equal(f.executionCount,2);assert.ok(Math.abs(f.account.ret-.0009)<1e-10);
});
