'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
// Synthetic, arbitrary prices only. Based on accounting behavior observed
// in a separate private native replay, not a copy of its market data.
// Two units, $100,000 starting equity, $1 per order, min tick .01.
const opens=[100,100.004,95.006,104.004,102.006,99.004,103.006,107];
const bars=opens.map((open,i)=>{const close=opens[i+1]??110;return {time:Date.UTC(2020,0,2,10+i)/1000,open,high:Math.max(open,close)+1,low:Math.min(open,close)-1,close};});
const opts={pointValue:1,mintick:.01,scriptFirst:true,executionModel:'tradingview-ohlc',baseSec:3600,preserveOpenPositions:true};
const header='//@version=6\nstrategy("Aureum native reference",overlay=true,initial_capital=100000,margin_long=0,margin_short=0,commission_type=strategy.commission.cash_per_order,commission_value=1)\nstart=timestamp("UTC",2020,1,2,10,0)\n';
const allFields=['netprofit_percent','grossprofit_percent','grossloss_percent','openprofit_percent'];
const details=['netprofit','grossprofit','grossloss','openprofit','openprofit_percent','avg_trade','opentrades.profit(0)','opentrades.commission(0)'];
const fills=['position_avg_price','closedtrades.entry_price(strategy.closedtrades-1)','closedtrades.exit_price(strategy.closedtrades-1)','avg_losing_trade','avg_winning_trade','equity','opentrades.profit(0)','opentrades.profit_percent(0)'];
const compare=(script,fields,expected,tradeExpected)=>{
 const src=header+script+'\n'+fields.map(x=>'plot(strategy.'+x+')').join('\n');
 const r=MS.run('pine',src,bars,opts),actual=r.plots.map(p=>p.v);
 for(let i=0;i<expected.length;i++)for(let j=0;j<fields.length;j++){
   const x=actual[j][i],y=expected[i][j];
   if(y===null)assert.equal(x,null,`bar ${i+1}: ${fields[j]}`);
   else assert.ok(Number.isFinite(x)&&Math.abs(x-y)<5.1e-7,`bar ${i+1}: ${fields[j]} actual=${x}, expected=${y}`);
 }
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,+t.entry.toFixed(2),+t.exit.toFixed(2),+t.pnl.toFixed(2)]),tradeExpected);
 const prefix=MS.run('pine',src,bars.slice(0,5),opts);
 prefix.plots.forEach((p,i)=>assert.deepEqual(p.v,actual[i].slice(0,5)));
};
const losing=`if time == start
    strategy.entry("L1", strategy.long,qty=2)
if time == start+3600000
    strategy.close("L1")
if time == start+10800000
    strategy.entry("L2",strategy.short,qty=2)
if time == start+18000000
    strategy.close("L2")`;
const winners=`if time == start+3600000
    strategy.entry("W1",strategy.long,qty=2)
if time == start+7200000
    strategy.close("W1")
if time == start+10800000
    strategy.entry("W2",strategy.short,qty=2)
if time == start+14400000
    strategy.close("W2")`;
const mixed=losing.replace('start+18000000','start+14400000');
test('reference-mode losing-trade percentage trace and tick-aligned market fills',()=>compare(losing,allFields,[
 [0,0,0,0],[-.001,0,.001,-998/99999],[-.01198,0,.01198,0],[-.01198,0,.01198,0],
 [-.01298,0,.01298,602/99987.02],[-.01298,0,.01298,-200/99987.02],[-.01598,0,.01598,0],[-.01598,0,.01598,0]
],[[1,2,100,95.01,-11.98],[4,6,102.01,103.01,-4]]));
test('reference-mode winning-trade commissions and open profit',()=>compare(winners,details,[
 [0,0,0,0,0,null,0,0],[0,0,0,0,0,null,0,0],[-1,0,1,17.98,1798/99999,null,15.98,1],
 [15.98,15.98,0,0,0,15.98,0,0],[14.98,15.98,1,6.02,602/100014.98,14.98,4.02,1],
 [20,20,0,0,0,10,0,0],[20,20,0,0,0,10,0,0],[20,20,0,0,0,10,0,0]
],[[2,3,95.01,104,15.98],[4,5,102.01,99,4.02]]));
test('reference-mode mixed-trade marks, commission-inclusive open-trade percent and fills',()=>compare(mixed,fills,[
 [null,null,null,null,null,100000,0,0],[100,null,null,null,null,99989.02,-11.98,-1198/201],
 [null,100,95.01,11.98,null,99988.02,0,0],[null,100,95.01,11.98,null,99988.02,0,0],
 [102.01,100,95.01,12.98,null,99993.04,4.02,402/205.02],
 [null,102.01,99,11.98,4.02,99992.04,0,0],[null,102.01,99,11.98,4.02,99992.04,0,0],[null,102.01,99,11.98,4.02,99992.04,0,0]
],[[1,2,100,95.01,-11.98],[4,5,102.01,99,4.02]]));
test('raw OHLC is unchanged by broker quantization; explicit UTC and IANA timestamps work',()=>{
 const r=MS.run('pine','//@version=6\nstrategy("Ticks")\nplot(open)\nplot(timestamp("UTC",2020,1,2,10,0))',bars,opts);
 assert.deepEqual(r.plots[0].v,opens);assert.equal(r.plots[1].v[0],Date.UTC(2020,0,2,10));
 const local=MS.run('pine','//@version=6\nindicator("Timezone")\nplot(timestamp("America/New_York",2020,1,2,10,0))',bars,opts);
 assert.equal(local.plots[0].v[0],Date.UTC(2020,0,2,15));
});
test('observed reference-mode positional immediate versus delayed market close semantics',()=>{
 const src=mixed.replace('strategy.close("L1")','strategy.close("L1","immediate",2,100,"alert",true)').replace('strategy.close("L2")','strategy.close("L2","delayed",2,100,"alert",false)');
 const fields=['closedtrades','closedtrades.entry_time(strategy.closedtrades-1)','closedtrades.exit_time(strategy.closedtrades-1)','closedtrades.entry_price(strategy.closedtrades-1)','closedtrades.exit_price(strategy.closedtrades-1)','closedtrades.profit(strategy.closedtrades-1)'];
 const first=[1,bars[1].time*1000,bars[1].time*1000,100,95.01,-11.98],second=[2,bars[4].time*1000,bars[5].time*1000,102.01,99,4.02];
 compare(src,fields,[[0,null,null,null,null,0],[0,null,null,null,null,0],first,first,first,second,second,second],[[1,1,100,95.01,-11.98],[4,5,102.01,99,4.02]]);
});

test('reference-mode commission is zero before any trade has closed',()=>{
 const src=header+losing+'\nplot(strategy.closedtrades.commission(strategy.closedtrades-1))';
 const result=MS.run('pine',src,bars,opts);
 assert.deepEqual(result.plots[0].v,[0,0,2,2,2,2,2,2]);
});
