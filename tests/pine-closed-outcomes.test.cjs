'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
// Three market orders yield a price gain of 6, a loss of 6, and a
// round trip at the same price (marks and entry/close open costs below).
const bars=[100,100,103,103,103,100,100,100,100,100].map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p}));
const setup=`if bar_index==0
    strategy.entry("Win",strategy.long)
if bar_index==1
    strategy.close("Win")
if bar_index==3
    strategy.entry("Loss",strategy.long)
if bar_index==4
    strategy.close("Loss")
if bar_index==6
    strategy.entry("Even",strategy.long)
if bar_index==7
    strategy.close("Even")`;
const run=(body, settings='', pointValue=2)=>MS.run('pine','//@version=6\nstrategy("Outcomes"'+settings+')\n'+body,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue});
const final=r=>r.plots.map(p=>p.v.at(-1));
test('win, loss and even counts update only when a trade is realized',()=>{
 const r=run(setup+'\nplot(strategy.wintrades)\nplot(strategy.losstrades)\nplot(strategy.eventrades)');
 assert.deepEqual(r.plots.map(p=>p.v),[[0,0,1,1,1,1,1,1,1,1],[0,0,0,0,0,1,1,1,1,1],[0,0,0,0,0,0,0,0,1,1]]);
});
test('gross gain and positive loss reconcile to net realized profit after costs',()=>{
 const r=run(setup+'\nplot(strategy.grossprofit)\nplot(strategy.grossloss)\nplot(strategy.netprofit)',',commission_type=strategy.commission.cash_per_order,commission_value=1');
 assert.deepEqual(r.strategy.trades.map(t=>t.pnl),[4,-8,-2]);
 assert.deepEqual(final(r),[4,10,-6]);
});
test('realized averages use their own population and do not fabricate unobserved values',()=>{
 const r=run(setup+'\nplot(strategy.avg_trade)\nplot(strategy.avg_winning_trade)\nplot(strategy.avg_losing_trade)',',commission_type=strategy.commission.cash_per_order,commission_value=1');
 assert.deepEqual(r.plots.map(p=>p.v[0]),[null,null,null]);
 assert.deepEqual(r.plots.map(p=>p.v[2]),[4,4,null]);
 assert.deepEqual(final(r),[-2,4,5]);
 assert.deepEqual(final(run(setup+'\nplot(strategy.grossprofit)\nplot(strategy.grossloss)\nplot(strategy.avg_trade)\nplot(strategy.wintrades)','',null)),[null,null,null,1]);
});
test('Pine default entry quantity quotes fixed and cash defaults independently of existing exposure',()=>{
 const body='if bar_index==0\n    strategy.entry("L",strategy.long,qty=3)\nplot(strategy.default_entry_qty(fill_price=100))';
 assert.deepEqual(final(run(body,',default_qty_value=5')),[5]);
 assert.deepEqual(final(run(body,',default_qty_value=500,default_qty_type=strategy.cash')),[2.5]);
 assert.throws(()=>run('plot(strategy.default_entry_qty(-1))'),/positive fill price/);
});
