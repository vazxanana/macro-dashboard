'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),MS=require('../assets/ms-script');
const from=1704067200,sec=300;
const bars=Array.from({length:18},(_,i)=>({time:from+i*sec,open:100+i,high:103+i,low:99+i,close:102+i,volume:15}));
const comp=bars.map((b,i)=>({...b,open:200+i,high:203+i,low:199+i,close:202+i}));
const source=(...lines)=>['//@version=6','indicator("Fixed string requests")',...lines].join('\n');
function run(code,external){
 const p=H.prepare(code,bars,MS,sec,external);
 return MS.run('pine',p.source,p.bars,{baseSec:sec,externalSeries:p.externalSeries}).plots.map(o=>o.v);
}
test('request planning and Pine runtime agree on chained const string aliases, literals and approved comparison feed',()=>{
 const code=source('const string PREFIX = "OANDA:" // keep comments inert','const string MARKET = PREFIX + \'EURUSD\'',
  'const string CHART = ""','const string FRAME = CHART + "5"','foreign=request.security(timeframe=FRAME, symbol=MARKET, expression=close)',
  'plot(foreign)','plot(request.security("OANDA:" + "EURUSD","" + "5",close))',
  'plot(request.security(CHART,CHART,close))','plot(MARKET=="OANDA:EURUSD" ? 1 : 0)').replace(/\n/g,'\r\n');
 assert.deepEqual(H.requirements(code,sec),[{symbol:'eurusd',sec}]);
 assert.throws(()=>run(code),/Load comparison candles/);
 const [first,second,chart,unchanged]=run(code,{'eurusd:300':comp});
 assert.deepEqual(first,comp.map(b=>b.close));assert.deepEqual(second,first);
 assert.deepEqual(chart,bars.map(b=>b.close));assert.deepEqual(unchanged,bars.map(()=>1));
});
test('constants cannot bypass market allowlist, source confirmation or approved interval validation',()=>{
 assert.throws(()=>H.requirements(source('const string MARKET="NYSE:"+"IBM"','plot(request.security(MARKET,"5",close))'),sec),/No exact historical feed/);
 assert.throws(()=>H.requirements(source('const string FRAME="5"','plot(request.security("",FRAME,close,lookahead=barmerge.lookahead_on))'),sec),/explicit \[1\]/);
 assert.throws(()=>H.requirements(source('const string FRAME="2W"','plot(request.security("",FRAME,close))'),sec),/supported numeric or daily interval/);
});
test('unsupported scopes, mutation, forwards, multiline, and dynamic values fail closed before any data is used',()=>{
 for(const lines of [
   ['const string FRAME=close>open?"5":"15"','plot(request.security("",FRAME,close))'],
   ['plot(request.security("",FRAME,close))','const string FRAME="5"'],
   ['const string FRAME="5"','FRAME:="15"','plot(request.security("",FRAME,close))'],
   ['const string FRAME="5"','f(FRAME) => request.security("",FRAME,close)','plot(f("5"))'],
   ['const string FRAME="5"','f() =>','    local=request.security("",FRAME,close)','    local','plot(f())'],
   ['const string FRAME="5"','  + "0"','plot(request.security("",FRAME,close))'],
   ['const string FRAME="5"','const string OTHER=FRAME + "\\n"','plot(request.security("",OTHER,close))'],
 ]) assert.throws(()=>H.requirements(source(...lines),sec),/earlier const string/);
 assert.throws(()=>H.requirements(source('string MARKET=close>open?"OANDA:EURUSD":""','plot(request.security(MARKET,"5",close))'),sec),/unmodified top-level const string/);
});
