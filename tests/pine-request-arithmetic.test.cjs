'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),MS=require('../assets/ms-script');
const from=1704067200,sec=300,htf=900;
const bars=Array.from({length:18},(_,i)=>({time:from+i*sec,open:100+2*i,high:106+3*i,low:98+i,close:104+2*i,volume:15}));
const comp=Array.from({length:6},(_,i)=>({time:from+i*htf,open:200+2*i,high:210+2*i,low:198+i,close:206+2*i}));
const source=(...lines)=>['//@version=6','indicator("Fixed requested arithmetic")',...lines].join('\n');
function run(code,rows=bars,external){
 const p=H.prepare(code,rows,MS,sec,external);
 return MS.run('pine',p.source,p.bars,{baseSec:sec,externalSeries:p.externalSeries}).plots.map(o=>o.v);
}
test('fixed HTF candle arithmetic is evaluated on aggregated candles with Pine precedence',()=>{
 const code=source('plot(request.security("","15",high-low))',
  'plot(request.security("","15",2*high-low))','plot(request.security("","15",2*(high-low)))',
  'plot(request.security("","15",(close-open)/open*100))','plot(request.security("","15",close/(open-open)))',
  'plot(request.security("","15",ta.sma(close,2)-open))');
 const values=run(code);
 assert.deepEqual(values.map(x=>x.slice(0,6)),[
  [null,null,14,14,14,20],[null,null,126,126,126,141],[null,null,28,28,28,40],
  [null,null,8,8,8,8/106*100],[null,null,null,null,null,null],[null,null,null,null,null,5],
 ]);
 assert.deepEqual(run(code,bars.slice(0,8)),values.map(p=>p.slice(0,8)));
});
test('fully offset named tuples read an approved foreign higher timeframe only after confirmation',()=>{
 const code=source('[rangePct,bodyPct]=request.security(timeframe="15",symbol="OANDA:EURUSD",expression=[(high-low)[1],((close-open)/open*100)[1]],lookahead=barmerge.lookahead_on)',
  'plot(rangePct)','plot(bodyPct)');
 assert.deepEqual(H.requirements(code,sec),[{symbol:'eurusd',sec:htf}]);
 assert.throws(()=>run(code),/Load comparison candles/);
 const values=run(code,bars,{'eurusd:900':comp});
 assert.deepEqual(values.map(x=>x.slice(0,7)),[[null,null,null,12,12,12,13],[null,null,null,3,3,3,6/202*100]]);
 assert.deepEqual(run(code,bars.slice(0,8),{'eurusd:900':comp}),values.map(p=>p.slice(0,8)));
});
test('unsupported scopes, unsafe offsets, unapproved markets and excessive grammar fail closed',()=>{
 const req=expr=>source('x=high','plot(request.security("","15",'+expr+'))');
 for(const expr of ['x-low','close?high:low','high+request.security("","5",close)','high[1]-low[1]','(high-low)[2]','ta.change(close)-open','(((((((((close)))))))))','close'+'+1'.repeat(65)])
  assert.throws(()=>H.prepare(req(expr),bars,MS,sec),/supported market ID/);
 assert.throws(()=>H.prepare(req('high-low[1]'),bars,MS,sec),/Parenthesize/);
 assert.throws(()=>run(source('plot(request.security("","15",high-low,lookahead=barmerge.lookahead_on))')),/explicit \[1\]/);
 assert.throws(()=>run(source('plot(request.security("NYSE:IBM","15",high-low))')),/No exact historical feed/);
 assert.throws(()=>run(source('plot(request.security_lower_tf(syminfo.tickerid,"1",high-low))')),/supported lower timeframe expression/);
});
