'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),MS=require('../assets/ms-script');
const from=1704067200,sec=300,ltf=60;
const bars=Array.from({length:6},(_,i)=>({time:from+i*sec,open:100,high:130,low:90,close:112,volume:15}));
const comp=[0,1,3,4,6,9,16,30].map((i,n)=>({time:from+i*ltf,open:200+2*n,high:206+3*n,low:198+n,close:204+2*n}));
const code=(...lines)=>['//@version=6','indicator("Closed intrabar arithmetic")',...lines].join('\n');
const evaluate=(script,rows,chart=bars)=>H.prepare(script,chart,MS,sec,rows);
const firstSeries=p=>Object.values(p.externalSeries);
test('derived lower tuples retain chronological aligned arrays for a sparse approved market',()=>{
 const script=code('[r,p,m,t]=request.security_lower_tf("OANDA:EURUSD","1",[high-low,(close-open)/open*100,ta.sma(close,2)-open,time])',
 'plot(array.size(r))','plot(array.sum(r))','plot(array.avg(p))','plot(array.avg(m))');
 const feed={'eurusd:60':comp}, p=evaluate(script,feed);
 assert.deepEqual(H.requirements(script,sec),[{symbol:'eurusd',sec:ltf}]);
 assert.throws(()=>evaluate(script),/Load comparison candles/);
 assert.deepEqual(firstSeries(p),[
   [[8,10,12,14],[16,18],[],[20],[],[]],
   [[200,202,204,206],[208,210],[],[212],[],[]].map(xs=>xs.map(x=>4/x*100)),
   [[null,3,3,3],[3,3],[],[3],[],[]],
   [[0,1,3,4],[6,9],[],[16],[],[]].map(xs=>xs.map(i=>(from+i*ltf)*1000)),
 ]);
 const plots=MS.run('pine',p.source,p.bars,{baseSec:sec,externalSeries:p.externalSeries}).plots.map(o=>o.v);
 assert.deepEqual(plots[0],[4,2,0,1,0,0]);assert.deepEqual(plots[1],[44,34,null,20,null,null]);
 assert.deepEqual(firstSeries(evaluate(script,feed,bars.slice(0,5))),firstSeries(p).map(x=>x.slice(0,5)));
});
test('short and empty licensed feeds have exact warm-up or empty scalar and tuple arrays',()=>{
 const script=code('a=request.security_lower_tf(syminfo.tickerid,"1",ta.sma(close,2)-open)',
 '[b,c]=request.security_lower_tf(syminfo.tickerid,"1",[high-low,close/(open-open)])');
 assert.deepEqual(firstSeries(evaluate(script,{'self:60':comp.slice(0,1)})),
 [[ [null],[],[],[],[],[] ],[ [8],[],[],[],[],[] ],[ [null],[],[],[],[],[] ]]);
 assert.deepEqual(firstSeries(evaluate(script,{'self:60':[]})),Array.from({length:3},()=>[[],[],[],[],[],[]]));
});
test('arithmetic does not relax bounds, offsets, options or independent lower data validation',()=>{
 for(const [req,error] of [
  ['request.security_lower_tf(syminfo.tickerid,"15",high-low)',/no higher/],
  ['request.security_lower_tf(syminfo.tickerid,"1",(high-low)[1])',/not security_lower_tf arguments/],
  ['request.security_lower_tf(syminfo.tickerid,"1",high-low,lookahead=barmerge.lookahead_on)',/not security_lower_tf arguments/],
  ['request.security_lower_tf("NYSE:IBM","1",high-low)',/No exact historical feed/],
  ['request.security_lower_tf(syminfo.tickerid,"1",open-request.security("","5",close))',/supported lower timeframe expression/],
  ['request.security_lower_tf(syminfo.tickerid,"1",ta.change(close)-open)',/supported lower timeframe expression/],
 ]) assert.throws(()=>evaluate(code('x='+req),{'self:60':comp}),error);
 assert.throws(()=>evaluate(code('x=request.security_lower_tf(syminfo.tickerid,"1",high-low)'),{'self:60':[comp[1],comp[0]]}),/Invalid comparison candle data/);
});
