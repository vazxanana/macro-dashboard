'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const H=require('../assets/astraea-htf'),MS=require('../assets/ms-script');
const from=1704067200,sec=300;
const bars=Array.from({length:18},(_,i)=>({time:from+i*sec,open:100+i,high:103+i,low:99+i,close:102+i,volume:15}));
const comp=bars.filter((_,i)=>i!==3).map((b,i)=>({...b,open:200+i,high:203+i,low:199+i,close:202+i}));
const source=(...lines)=>['//@version=6','indicator("Requested chart context")',...lines].join('\n');
function run(code,rows=bars,external,baseSec=sec,HTF=H,Pine=MS){
 const p=HTF.prepare(code,rows,Pine,baseSec,external);
 return Pine.run('pine',p.source,p.bars,{baseSec,externalSeries:p.externalSeries}).plots.map(o=>o.v);
}
test('empty chart symbol and chart timeframe aliases share the fixed historical series',()=>{
 const src=source(
   'plot(request.security("","",close))',
   'plot(request.security(expression=close,symbol=\'\',timeframe=timeframe.period))',
   'plot(request.security(syminfo.tickerid,"5",close))',
   'plot(request.security(syminfo.tickerid,timeframe.period,close))',
   'plot(request.security("", "15", close))',
 );
 assert.deepEqual(H.requirements(src,sec),[]);
 assert.deepEqual(H.requirements(src),[]);
 assert.equal(Object.keys(H.prepare(src,bars,MS,sec).externalSeries).length,2);
 const found=run(src);
 found.slice(0,4).forEach(o=>assert.deepEqual(o,bars.map(b=>b.close)));
 assert.deepEqual(found[4].slice(0,6),[null,null,104,104,104,107]);
 assert.deepEqual(run(src,bars.slice(0,8)),found.map(p=>p.slice(0,8)));
});
test('licensed external chart-interval requests use exact supplied candles and preserve gaps',()=>{
 const src=source(
  '[c,t]=request.security(timeframe=timeframe.period,expression=[close,time],symbol="OANDA:EURUSD",gaps=barmerge.gaps_on)',
  'plot(c)','plot(t)',
  'plot(request.security("OANDA:EURUSD","",close[1],lookahead=barmerge.lookahead_on))',
 );
 assert.deepEqual(H.requirements(src,sec),[{symbol:'eurusd',sec:300}]);
 assert.deepEqual(H.requirements(src),[{symbol:'eurusd',sec:null}]);
 assert.throws(()=>run(src),/Load comparison candles for eurusd at 300 seconds/);
 const values=run(src,bars,{'eurusd:300':comp});
 assert.deepEqual(values[0].slice(0,6),[202,203,204,null,205,206]);
 assert.deepEqual(values[1].slice(0,6),[from,from+300,from+600,null,from+1200,from+1500].map(t=>t===null?null:t*1000));
 // The prior observation changes when the next foreign bar opens. The
 // missing fourth bar carries the preceding offset value with default gaps.
 assert.deepEqual(values[2].slice(0,6),[null,202,203,203,204,205]);
 const editor=H.runScript(src,bars,MS,sec,{'eurusd:300':comp},{market:'btcusd',scriptFirst:true,executionModel:'tradingview-ohlc'});
 assert.deepEqual(editor.plots.map(p=>p.v),values);
 const computed=H.prepare(src,bars,MS,undefined,{'eurusd:300':comp});
 assert.equal(Object.keys(computed.externalSeries).length,3);
 assert.throws(()=>H.prepare(src,bars.slice(0,1),MS,undefined,{'eurusd:300':comp}),/exact chart interval/);
});
test('license/confirmation boundary and nested scope remain explicit',()=>{
 assert.throws(()=>H.requirements(source('plot(request.security("NYSE:IBM",timeframe.period,close))'),sec),/No exact historical feed/);
 assert.throws(()=>run(source('plot(request.security("","",close,lookahead=barmerge.lookahead_on))')),/explicit \[1\]/);
 assert.throws(()=>run(source('plot(request.security("","15",request.security("","",close)))')),/supported market ID/);
 assert.throws(()=>run(source('plot(request.security_lower_tf("","",close))')),/supported market ID/);
});
test('browser global shares the same chart aliases and confirmation results',()=>{
 const ctx={};ctx.window=ctx;
 for(const f of ['astraea-htf','ms-script'])
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/'+f+'.js'),'utf8'),ctx);
 const code=source('plot(request.security("",timeframe.period,ta.ema(close,3)))');
 assert.deepEqual(JSON.parse(JSON.stringify(run(code,bars,undefined,sec,ctx.AstraeaHTF,ctx.MS_SCRIPT))),run(code));
});
test('synthetic preflight runs self aliases but never invents external alias data',()=>{
 const gate=require('../assets/astraea-pine-preflight');
 assert.equal(gate.check({code:source('plot(request.security("",timeframe.period,close))'),kind:'indicator'},MS,H).finitePlots,2);
 assert.throws(()=>gate.check({code:source('plot(request.security("EURUSD","",close))'),kind:'indicator'},MS,H),e=>e.missingData===true);
});
