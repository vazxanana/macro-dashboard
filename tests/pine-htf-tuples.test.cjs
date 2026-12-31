'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const HTF=require('../assets/astraea-htf');
const MS=require('../assets/ms-script');
const hours=Array.from({length:10},(_,i)=>i);
const bars=hours.flatMap(h=>[0,1,2,3].map(i=>{
  const close=100+10*h+i;
  return {time:1704067200+h*3600+i*900,open:close-.5,high:close+1,low:close-1,close,volume:1};
}));
const compare=hours.map(h=>{
  const open=200+10*h;
  return {time:1704067200+h*3600,open,high:open+8,low:open-2,close:open+4,volume:1};
});
const ext={'eurusd:3600':compare};
const code=(...lines)=>['//@version=6','indicator("Historical request tuple")',...lines].join('\n');
function run(source,input=bars,extra=ext){
  const p=HTF.prepare(source,input,MS,900,extra);
  return MS.run('pine',p.source,p.bars,{baseSec:900,externalSeries:p.externalSeries}).plots.map(x=>x.v);
}
test('standard OHLC, time and TA tuple snapshots only appear on confirming chart closes',()=>{
  const src=code(
    '[o,h,l,c,t,a] = request.security(syminfo.tickerid, "60", [open, high, low, close, time, ta.sma(close, 2)], gaps=barmerge.gaps_on)',
    'plot(o)','plot(h)','plot(l)','plot(c)','plot(t)','plot(a)');
  const plots=run(src);
  function sparse(v){return hours.flatMap((h)=>[null,null,null,v(h)]);}
  assert.deepEqual(plots,[
    sparse(h=>99.5+10*h),sparse(h=>104+10*h),sparse(h=>99+10*h),
    sparse(h=>103+10*h),sparse(h=>(1704067200+h*3600)*1000),
    sparse(h=>h===0?null:98+10*h)
  ]);
  const prefix=run(src,bars.slice(0,31));
  assert.deepEqual(prefix,plots.map(p=>p.slice(0,31)));
});
test('supplied external tuple and scalar use the same aligned snapshot and one source request',()=>{
  const src=code(
    '[h,l,t] = request.security("OANDA:EURUSD", "60", [high[ 1 ], low[1], time[1]], gaps=barmerge.gaps_on, lookahead=barmerge.lookahead_on)',
    's = request.security("eurusd", "60", high[1], barmerge.gaps_on, barmerge.lookahead_on)',
    'plot(h)','plot(l)','plot(t)','plot(s)');
  assert.deepEqual(HTF.requirements(src,900),[{symbol:'eurusd',sec:3600}]);
  const plt=run(src), v=f=>hours.flatMap(h=>[h?f(compare[h-1]):null,null,null,null]);
  assert.deepEqual(plt,[v(b=>b.high),v(b=>b.low),v(b=>b.time*1000),v(b=>b.high)]);
  assert.equal(Object.keys(HTF.prepare(src,bars,MS,900,ext).externalSeries).length,3,'tuple projects share scalar cache');
  const truncated=compare.slice(0,7), prefix=run(src,bars.slice(0,27),{'eurusd:3600':truncated});
  assert.deepEqual(prefix,plt.map(p=>p.slice(0,27)));
  const future=compare.map((b,i)=>i<7?b:{...b,open:b.open+800,high:b.high+800,low:b.low+800,close:b.close+800});
  assert.deepEqual(run(src,bars,{'eurusd:3600':future}).map(p=>p.slice(0,28)),plt.map(p=>p.slice(0,28)));
  assert.throws(()=>HTF.prepare(src,bars,MS,900,{}),/Load comparison candles for eurusd/);
});
test('a missing higher source bucket carries the entire confirmed tuple unless gaps are requested',()=>{
  const src=code('[o,c] = request.security("EUR_USD", "60", [open, close])','plot(o)','plot(c)');
  const missing={'eurusd:3600':compare.filter((_,i)=>i!==4)};
  const [o,c]=run(src,bars,missing);
  assert.deepEqual(o.slice(15,24),[230,230,230,230,230,230,230,230,250]);
  assert.deepEqual(c.slice(15,24),[234,234,234,234,234,234,234,234,254]);
  const sparse=run(src.replace('[open, close])','[open, close], gaps=barmerge.gaps_on)'),bars,missing);
  assert.deepEqual(sparse.map(v=>v.slice(15,24)),[
    [230,null,null,null,null,null,null,null,250],
    [234,null,null,null,null,null,null,null,254]
  ]);
});
test('reject unoffset or mixed lookahead tuples, unlicensed market, and over-wide tuple',()=>{
  for(const membership of ['[open, close]','[open[1], close]']){
    assert.throws(()=>run(code('[a,b] = request.security("eurusd", "60", '+membership+', lookahead=barmerge.lookahead_on)','plot(a)')),/Lookahead requires an explicit/);
  }
  assert.throws(()=>run(code('[a,b]=request.security("eufoo", "60", [open, close])','plot(a)')),/No exact historical feed/);
  assert.throws(()=>run(code('[a,b]=request.security(syminfo.tickerid, "60", ['+Array(41).fill('open').join(',')+'])','plot(a)')),/At most 40 higher timeframe tuple fields/);
  assert.throws(()=>run(code('[a,b]=request.security("eurusd", "1", [open[1], close[1]], lookahead=barmerge.lookahead_on)','plot(a)')),/Lower-timeframe lookahead/);
});
