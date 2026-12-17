'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:1700006400+60*i,open:100+i,high:102+i,low:99+i,close:101+i}));
const base='//@version=6\nstrategy("Trades",initial_capital=10000)\nif bar_index == 0\n    strategy.entry("L",strategy.long,qty=2)\n    strategy.exit("X","L",stop=90)\nif bar_index == 2\n    strategy.close("L")\n';
test('trade inspection returns observed fills, size, timestamps and marked profit without future leakage',()=>{
 const source=base+'plot(strategy.opentrades.entry_price(0))\nplot(strategy.opentrades.size(0))\nplot(strategy.opentrades.profit(0))\nplot(strategy.closedtrades.exit_price(0))\nplot(strategy.closedtrades.profit(0))\nplot(strategy.closedtrades.entry_bar_index(0))\nplot(strategy.closedtrades.exit_bar_index(0))\nplot(strategy.closedtrades.entry_id(0) == "L" ? 1 : 0)\nplot(strategy.closedtrades.exit_time(0))\nplot(strategy.openprofit)';
 const p=MS.run('pine',source,B,{pointValue:1,scriptFirst:true}).plots.map(x=>x.v);
 assert.deepEqual(p,[[null,101,101,null,null,null],[null,2,2,null,null,null],[null,2,4,null,null,null],[null,null,null,103,103,103],[null,null,null,4,4,4],[null,null,null,1,1,1],[null,null,null,3,3,3],[0,0,0,1,1,1],[null,null,null,...Array(3).fill(B[3].time*1000)],[0,2,4,0,0,0]]);
 assert.deepEqual(MS.run('pine',source,B.slice(0,5),{pointValue:1,scriptFirst:true}).plots.map(x=>x.v),p.map(x=>x.slice(0,5)));
});
test('unknown strategy APIs fail explicitly rather than silently passing',()=>{
 assert.throws(()=>MS.run('pine',base+'strategy.risk.max_drawdown(10)\nplot(close)',B,{pointValue:1,scriptFirst:true}),/Unsupported strategy function/);
});
