'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const bars=(open)=>Array.from({length:6},(_,i)=>i===2?{time:i*60,open,high:115,low:85,close:100}:{time:i*60,open:100,high:101,low:99,close:100});
const run=(side,open,model)=>MS.run('pine','//@version=6\nstrategy("Path")\nif bar_index == 0\n    strategy.entry("E",strategy.'+side+',qty=1)\n    strategy.exit("X","E",stop='+ (side==='long'?90:110)+',limit='+(side==='long'?110:90)+')',bars(open),{baseSec:60,scriptFirst:true,pointValue:1,executionModel:model}).strategy.trades[0];
test('documented high-first and low-first paths resolve established long and short brackets',()=>{
 assert.equal(run('long',109,'tradingview-ohlc').exit,110);
 assert.equal(run('long',91,'tradingview-ohlc').exit,90);
 assert.equal(run('short',91,'tradingview-ohlc').exit,90);
 assert.equal(run('short',109,'tradingview-ohlc').exit,110);
 assert.equal(run('long',109,undefined).exit,90);
});
test('opening gaps are filled before an inferred path',()=>{
 assert.equal(run('long',112,'tradingview-ohlc').exit,112);
 assert.equal(run('short',88,'tradingview-ohlc').exit,88);
});
