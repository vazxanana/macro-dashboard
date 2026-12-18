'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const bars=[100,100,103,103,103,100,100,100].map((p,i)=>({time:1700000000+i*60,open:p,high:i===4?104:p,low:p,close:i===4?104:p}));
const src=`//@version=6
strategy("Percent statistics",initial_capital=1000,commission_type=strategy.commission.cash_per_order,commission_value=1)
if bar_index==0
    strategy.entry("Win",strategy.long,qty=2)
if bar_index==1
    strategy.close("Win")
if bar_index==3
    strategy.entry("Loss",strategy.long,qty=2)
if bar_index==4
    strategy.close("Loss")
plot(strategy.netprofit_percent)
plot(strategy.grossprofit_percent)
plot(strategy.grossloss_percent)
plot(strategy.openprofit_percent)`;
const opts={pointValue:1,scriptFirst:true,executionModel:'tradingview-ohlc'};
const approx=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,x+' != '+y);
test('closed returns use initial capital; unrealized return uses realized equity',()=>{
 const r=MS.run('pine',src,bars,opts),p=r.plots.map(x=>x.v);
 assert.deepEqual(r.strategy.trades.map(t=>t.pnl),[4,-8]);
 for(const row of [p[0],p[1],p[2]])assert.equal(row[0],0);
 approx(p[0][2],.4);approx(p[1][2],.4);approx(p[2][2],0);
 approx(p[0][5],-.4);approx(p[1][5],.4);approx(p[2][5],.8);
 approx(p[0][4],.3);approx(p[2][4],.1);
 approx(p[3][4],200/1003);
 approx(p[3][5],0);
 const prefix=MS.run('pine',src,bars.slice(0,5),opts);
 prefix.plots.forEach((x,i)=>assert.deepEqual(x.v,p[i].slice(0,5)));
});
test('unknown contract point value never fabricates return percentages',()=>{
 const s='//@version=6\nstrategy("Unknown")\nplot(strategy.netprofit_percent)\nplot(strategy.grossprofit_percent)\nplot(strategy.grossloss_percent)\nplot(strategy.openprofit_percent)';
 assert.ok(MS.run('pine',s,bars,{scriptFirst:true}).plots.every(p=>p.v.every(v=>v===null)));
});
