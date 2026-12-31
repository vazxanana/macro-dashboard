'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[100,100,105,105,105].map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p}));
const run=(mintick,syminfo={})=>MS.run('pine',[
  '//@version=6','indicator("Contract scale")','plot(syminfo.minmove)',
  'plot(syminfo.pricescale)','plot(syminfo.minmove / syminfo.pricescale)','plot(syminfo.mintick)'
].join('\n'),bars,{baseSec:60,mintick,syminfo}).plots.map(p=>p.v[0]);

// https://www.tradingview.com/pine-script-docs/concepts/chart-information/
test('symbol tick components preserve consistent exchange metadata',()=>{
  assert.deepEqual(run(.25,{minmove:25,pricescale:100}),[25,100,.25,.25]);
  assert.deepEqual(run(.25),[1,4,.25,.25]);
});
test('derived integer components reproduce the broker tick even for non-reciprocal increments',()=>{
  for(const tick of [2.5,5,.15,.03,.00003,2.5e-8,1/32,1/128,.01]){
    const [move,scale,ratio,actual]=run(tick,{minmove:1,pricescale:100});
    assert.ok(Number.isSafeInteger(move)&&move>0&&Number.isSafeInteger(scale)&&scale>0);
    assert.equal(ratio,tick);
    assert.equal(actual,tick);
  }
});
test('a target built from symbol components matches relative tick exits and profit',()=>{
  const source=['//@version=6','strategy("Price scale")','tick = syminfo.minmove / syminfo.pricescale',
    'if bar_index==0','    strategy.entry("A",strategy.long,qty=3)',
    '    strategy.exit("X","A",limit=close+2*tick)','plot(strategy.netprofit)'].join('\n');
  const options={scriptFirst:true,executionModel:'tradingview-ohlc',mintick:2.5,baseSec:60,pointValue:2,quantityStep:1,preserveOpenPositions:true};
  for(const code of [source,source.replace('limit=close+2*tick','profit=2')]){
    const r=MS.run('pine',code,bars,options);
    assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.pnl]),[[1,2,100,105,30]]);
    assert.equal(r.plots[0].v.at(-1),30);
  }
});
