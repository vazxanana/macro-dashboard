'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const bars=[{open:100,close:101},{open:102,close:105},{open:110,close:111},{open:112,close:113},{open:114,close:115}].map((b,i)=>({...b,high:Math.max(b.open,b.close),low:Math.min(b.open,b.close),time:1700000000+i*60}));
const base='//@version=6\nstrategy("Close arguments", initial_capital=10000, margin_long=0)\nif bar_index==0\n    strategy.entry("L",strategy.long,qty=2)\nif bar_index==1\n    ';
const run=command=>MS.run('pine',base+command,bars,{scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'}).strategy.trades[0];
test('sixth positional strategy.close parameter is immediately, not alert_message',()=>{
 const named=run('strategy.close("L",qty=2,immediately=true)');
 const positional=run('strategy.close("L","exit",2,100,"message",true)');
 assert.equal(named.j,1);assert.equal(positional.j,1);assert.equal(positional.exit,105);assert.equal(positional.pnl,named.pnl);
 const delayed=run('strategy.close("L","exit",2,100,"message")');
 assert.equal(delayed.j,2);assert.equal(delayed.exit,110);
});
test('v6 rejects a boolean in the fifth positional argument, which is a string alert_message',()=>{
 assert.throws(()=>run('strategy.close("L","exit",2,100,true)'),/alert_message must be a string/);
 assert.throws(()=>run('strategy.close("L","exit",2,100,"message","true")'),/immediately must be a boolean/);
});
