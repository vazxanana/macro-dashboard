'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
const run=(source,prices)=>H.runScript('//@version=6\n'+source,
  prices.map((p,i)=>({time:i*60,open:p,high:p+1,low:p-1,close:p,volume:5})),
  P,60,{},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,preserveOpenPositions:true});
function near(actual,expected,i){
  if(expected===null)return assert.equal(actual,null,'bar '+i);
  assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<1e-8,'bar '+i+' got '+actual+' expected '+expected);
}
test('RSI uses consecutive observed closes even when each update is separated by gaps',()=>{
  const r=run('indicator("Observed changes")\ns=bar_index%2==0?close:na\nplot(ta.rsi(s,2))',[10,99,12,99,11,99,14,99,10]);
  const observed=r.plots[0].v.filter((_,i)=>i%2===0);
  [null,null,200/3,800/9,32].forEach((v,i)=>near(observed[i],v,i));
});

test('CCI uses the requested number of valid prices across gaps and length changes',()=>{
  let seed=461;
  const prices=Array.from({length:7900},()=>100+(seed=seed*16807%2147483647)%55);
  const r=run('indicator("CCI")\ns=bar_index%3==1?na:close\nplot(ta.cci(source=s,length=2+bar_index%12))',prices);
  const seen=[];
  prices.forEach((p,i)=>{
    if(i%3===1)return;
    seen.push(p);
    const n=2+i%12,w=seen.slice(-n),mean=w.reduce((a,b)=>a+b,0)/n;
    const mad=w.reduce((a,b)=>a+Math.abs(b-mean),0)/n;
    near(r.plots[0].v[i],w.length<n||!mad?null:(p-mean)/(.015*mad),i);
  });
});

test('oscillators on confirmed sparse closes agree with native 3-minute calculations on update bars',()=>{
  const prices=[10,12,11,14,10,8,12,14,11,15].flatMap(p=>[p,p,p]);
  const r=run([
    'strategy("Momentum on confirmed closes")',
    '[x,hr,hc]=request.security("","3",[close,ta.rsi(close,2),ta.cci(close,3)],gaps=barmerge.gaps_on)',
    'r=ta.rsi(x,2)',
    'c=ta.cci(x,3)',
    'if not na(x) and r>75 and c>50',
    '    strategy.entry("L",strategy.long,qty=2)',
    'if not na(x) and r<40 and c<0',
    '    strategy.close("L")',
    'plot(hr)','plot(hc)','plot(r)','plot(c)'
  ].join('\n'),prices);
  for(let i=2;i<prices.length;i+=3){
    near(r.plots[2].v[i],r.plots[0].v[i],i);
    near(r.plots[3].v[i],r.plots[1].v[i],i);
  }
  assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.pnl]),[[12,15,2,-4],[24,27,2,8]]);
});
