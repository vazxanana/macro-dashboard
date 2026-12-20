'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[99,100,101,103,100,98,97,102].map((p,i)=>({time:1704067200+i*60,open:p,high:p,low:p,close:p}));
const run=(body,header='indicator("Named signals")',opts={})=>MS.run('pine','//@version=6\n'+header+'\n'+body,bars,{baseSec:60,...opts});
const plots=r=>r.plots.map(p=>p.v);
// https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-5/#supporting-functions
test('named crossover, crossunder and cross bind both series without changing signal bars',()=>{
 const up=[0,0,1,0,0,0,0,1], down=[0,0,0,0,0,1,0,0], either=[0,0,1,0,0,1,0,1];
 const bodies=['ta.crossover(source2=100, source1=close)','ta.crossunder(close, source2=100)','ta.cross(source1=close, source2=100)'];
 assert.deepEqual(plots(run(bodies.map(expr=>'plot('+expr+'?1:0)').join('\n'))),[up,down,either]);
});
test('a strategy using named crosses fills on the opens after the same crossover signals',()=>{
 const body='up=ta.crossover(source2=100, source1=close)\ndown=ta.crossunder(source2=100, source1=close)\nif up\n    strategy.entry("L", strategy.long)\nif down\n    strategy.close("L")';
 const r=run(body,'strategy("Named cross fills")',{scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'});
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit]),[[3,6,103,97]]);
});
test('a named cumulative source contributes the same values as a positional source',()=>{
 assert.deepEqual(plots(run('plot(ta.cum(source=close-100))\nplot(ta.cum(close-100))')),Array(2).fill([-1,-1,0,3,3,1,-2,0]));
});
