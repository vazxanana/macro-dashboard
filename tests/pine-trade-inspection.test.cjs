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
 assert.throws(()=>MS.run('pine',base+'strategy.risk.not_a_rule(10)\nplot(close)',B,{pointValue:1,scriptFirst:true}),/Unsupported strategy function/);
});
test('a flat fractional fill cannot generate a negative drawdown or trigger a run-up entry',()=>{
 const price=99999.99,input=B.map(b=>({...b,open:price,high:price,low:price,close:price}));
 const source=['//@version=6','strategy("Flat",margin_long=0,margin_short=0)',
   'if bar_index==0','    strategy.entry("A",strategy.long,qty=17.1)',
   'if bar_index==1','    strategy.close("A")',
   'if bar_index==2 and strategy.closedtrades.max_runup(0)>0','    strategy.entry("False",strategy.short,qty=1)',
   'plot(strategy.closedtrades.max_drawdown(0))','plot(strategy.closedtrades.max_runup(0))','plot(strategy.position_size)'].join('\n');
 const r=MS.run('pine',source,input,{scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,quantityStep:.1,pointValue:100,preserveOpenPositions:true});
 assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[0,0,0]);
});

test('partial trade excursions retain the allocated entry fee across contract sizes',()=>{
 let seed=127;
 for(let i=0;i<80;i++){
  seed=seed*16807%2147483647;
  const price=(100000+seed%10000000)/100,units=1+seed%99,pointValue=[10,100,100000][i%3];
  const input=B.map(b=>({...b,open:price,high:price,low:price,close:price}));
  const source=['//@version=6','strategy("Flat",margin_long=0,margin_short=0,commission_type=strategy.commission.cash_per_order,commission_value=1)',
   'if bar_index==0','    strategy.entry("A",strategy.long,qty=10)',
   'if bar_index==1','    strategy.close("A",qty='+units/10+')',
   'if bar_index==2','    strategy.close_all()',
   'plot(strategy.closedtrades.max_drawdown(0))','plot(strategy.closedtrades.max_drawdown(1))'].join('\n');
  const r=MS.run('pine',source,input,{scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,quantityStep:.1,pointValue});
  const [a,b]=r.plots.map(p=>p.v.at(-1));
  assert.ok(Math.abs(a-units/100)<1e-12&&Math.abs(b-(100-units)/100)<1e-12,'case '+i+' '+[a,b]);
 }
});
