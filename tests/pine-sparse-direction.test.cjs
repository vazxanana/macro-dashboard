'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const candles=prices=>prices.map((p,i)=>({time:i*60,open:p,high:p+1,low:p-1,close:p,volume:1}));
const run=(code,prices)=>H.runScript('//@version=6\n'+code,candles(prices),P,60,{},{market:'xau',mintick:.01,pointValue:1,quantityStep:1,scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true});

test('rising and falling compare with prior valid observations and reject ties',()=>{
  const r=run('indicator("Direction")\nx=bar_index%2==0?close:na\nplot(ta.rising(x,2)?1:0)\nplot(ta.falling(x,2)?1:0)',
    [10,100,8,100,11,0,11,0,7,100,7,100,8]);
  assert.deepEqual(r.plots[0].v,[0,0,0,0,1,0,0,0,0,0,0,0,1]);
  assert.deepEqual(r.plots[1].v,[0,0,0,0,0,0,0,0,1,0,0,0,0]);
});

test('a 5000-bar trend test keeps the full comparison window across rollover',()=>{
  const prices=Array.from({length:5010},(_,i)=>i+1);
  const code='//@version=6\nindicator("Wide")\nn=barstate.islast?5000:1\nplot(ta.rising(close,n)?1:0)\nplot(ta.falling(-close,n)?1:0)';
  for(const expected of [1,0]){
    prices[9]=expected?10:5010;
    const r=P.run('pine',code,candles(prices),{baseSec:60});
    assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[expected,expected]);
  }
});

test('sparse 3-minute trend signals drive both sides of a reversal',()=>{
  const r=run([
    'strategy("Direction")',
    'x=request.security("","3",close,gaps=barmerge.gaps_on)',
    'if ta.rising(x,2)',
    '    strategy.entry("L",strategy.long,qty=2)',
    'if ta.falling(x,2)',
    '    strategy.entry("S",strategy.short,qty=1)',
    'plot(strategy.netprofit)'
  ].join('\n'),[10,9,12,13,8,6,11,10].flatMap(p=>[p,p,p]));
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.entry,t.exit,t.pnl]),
    [['L',9,15,13,6,-14],['S',15,21,6,10,-4]]);
  assert.equal(r.plots[0].v.at(-1),-18);
});

test('sparse TSI processes the same changes as its compact price sequence',()=>{
  const prices=[8,6,10,12,14,11,10,9,13,15,18,13];
  const dense=run('indicator("Dense")\nplot(ta.tsi(close,2,3))',prices);
  const sparse=run('indicator("Sparse")\nplot(ta.tsi(bar_index%3==0?close:na,2,3))',prices.flatMap(p=>[p,100,100]));
  assert.ok(dense.plots[0].v.some(Number.isFinite));
  assert.deepEqual(sparse.plots[0].v.filter((_,i)=>i%3===0),dense.plots[0].v);
});

test('changing sparse lookbacks agree with independent minima and maxima across 8000 bars',()=>{
  let seed=7201;
  const prices=Array.from({length:8000},()=>100+(seed=seed*16807%2147483647)%47);
  const r=run('indicator("Adaptive")\nx=bar_index%4==1?na:close\nn=1+bar_index%17\nplot(ta.rising(x,n)?1:0)\nplot(ta.falling(x,n)?1:0)',prices);
  const history=[];
  prices.forEach((p,i)=>{
    const n=i%17+1,prior=history.slice(-n),valid=i%4!==1,ready=valid&&prior.length===n;
    assert.equal(r.plots[0].v[i],Number(ready&&p>Math.max(...prior)),'rising '+i);
    assert.equal(r.plots[1].v[i],Number(ready&&p<Math.min(...prior)),'falling '+i);
    if(valid)history.push(p);
  });
});
