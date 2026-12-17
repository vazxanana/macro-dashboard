'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=[100,100,65,65,65,65].map((p,i)=>({time:1700006400+i*60,open:p,high:p,low:p,close:p}));
const source='//@version=6\nstrategy("Margin",initial_capital=1000,margin_long=25)\nif bar_index == 0\n    strategy.entry("L",strategy.long,qty=20)\n    strategy.exit("X","L",stop=10)\nplot(strategy.position_size)\nplot(strategy.margin_liquidation_price)';
test('explicit margin reduces undercollateralized long by documented fourfold cover amount',()=>{
 const r=MS.run('pine',source,B,{pointValue:1,quantityStep:1,scriptFirst:true});
 assert.deepEqual(r.plots[0].v,[0,20,16,16,16,16]);
 assert.ok(Math.abs(r.plots[1].v[1]-1000/15)<1e-8);
 assert.equal(r.strategy.trades[0].why,'margin');assert.equal(r.strategy.trades[0].qty,4);assert.equal(r.strategy.trades[0].exit,65);
});
test('margin rejects orders above buying power and requires verified metadata',()=>{
 const r=MS.run('pine',source.replace('qty=20','qty=50'),B,{pointValue:1,quantityStep:1,scriptFirst:true});
 assert.deepEqual(r.plots[0].v,[0,0,0,0,0,0]);
 assert.throws(()=>MS.run('pine',source,B,{pointValue:1,scriptFirst:true}),/minimum quantity increment/);
});
test('short margin liquidation uses signed price direction',()=>{
 const candles=[100,100,135,135,135,135].map((p,i)=>({time:1700006400+i*60,open:p,high:p,low:p,close:p}));
 const r=MS.run('pine',source.replace('margin_long','margin_short').replace('strategy.long','strategy.short').replace('stop=10','stop=200'),candles,{pointValue:1,quantityStep:1,scriptFirst:true});
 assert.deepEqual(r.plots[0].v,[0,-20,0,0,0,0]);
 assert.equal(r.strategy.trades[0].why,'margin');
});
