'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
const run=(body,bars)=>H.runScript('//@version=6\n'+body,bars,P,60,{},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,preserveOpenPositions:true});
const candles=(n,offset=100)=>Array.from({length:n},(_,i)=>({time:i*60,open:offset+i,high:offset+i+2,low:offset+i-2,close:offset+i,volume:1}));

test('missing highs and lows never become zero in stochastic windows',()=>{
  for(const offset of [100,-100]){
    const r=run('indicator("Sparse")\nh=bar_index==1?na:high\nl=bar_index==2?na:low\nplot(ta.stoch(close,h,l,3))',candles(6,offset));
    // At bar 2, the high is 4 and the low is -2 relative to the offset.
    assert.equal(r.plots[0].v[2],100*4/6);
  }
  const empty=run('indicator("Empty")\nplot(ta.stoch(close,high,float(na),3))',candles(6));
  assert.deepEqual(empty.plots[0].v,Array(6).fill(null));
});

test('a sparse higher-timeframe range does not trigger a spurious entry',()=>{
  const code=[
    'strategy("Sparse oscillator")',
    '[c,h,l]=request.security("","3",[close,high,low],gaps=barmerge.gaps_on)',
    'k=ta.stoch(c,h,l,3)',
    'if k>80',
    '    strategy.entry("L",strategy.long)',
    'plot(k)',
    'plot(strategy.position_size)'
  ].join('\n');
  const r=run(code,candles(15));
  assert.equal(r.plots[0].v[2],100*4/6);
  assert.equal(r.plots[0].v[3],null);
  assert.equal(r.plots[0].v[5],100*7/9);
  assert.equal(r.plots[0].v[8],100*10/12);
  assert.equal(r.plots[1].v.indexOf(1),9);
});

test('random sparse stochastic lookbacks agree with independent price ranges',()=>{
  const bars=candles(6800);
  let seed=811;
  for(const b of bars){
    seed=seed*16807%2147483647;
    b.open=b.close=100+seed%70;b.high=b.close+3;b.low=b.close-1;
  }
  const code=[
    'indicator("Window")',
    'h=bar_index%5==0?na:high',
    'l=bar_index%4==0?na:low',
    's=bar_index%7==0?na:close',
    'n=2+bar_index%13',
    'plot(ta.stoch(period=n,source=s,valley=l,peak=h))'
  ].join('\n');
  const highs=[],lows=[],actual=run(code,bars).plots[0].v;
  bars.forEach((b,i)=>{
    if(i%5)highs.push(b.high);
    if(i%4)lows.push(b.low);
    const n=2+i%13,hi=Math.max(...highs.slice(-n)),lo=Math.min(...lows.slice(-n));
    const expected=i+1<n||i%7===0||hi<=lo?null:100*(b.close-lo)/(hi-lo);
    assert.equal(actual[i],expected,'bar '+i);
  });
});
