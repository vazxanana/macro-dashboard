'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../assets/astraea-htf'),P=require('../assets/ms-script');
const sec=300,from=1704067200;
const bars=Array.from({length:24},(_,i)=>({time:from+sec*i,open:100+i,high:102+i,low:99+i,close:101+i}));
const include=Array.from({length:8},(_,i)=>i).filter(i=>i!==2);
const foreign=include.map(i=>({time:from+900*i,open:200+i,high:203+i,low:199+i,close:202+i}));
function source(...body){return ['//@version=6','indicator("Named security")',...body].join('\n');}
function run(code,B=bars,external,htf=T,pine=P){
 const p=htf.prepare(code,B,pine,sec,external);
 return pine.run('pine',p.source,p.bars,{baseSec:sec,externalSeries:p.externalSeries}).plots.map(o=>o.v);
}
test('all-named and mixed calls agree with positional defaults and are deduplicated',()=>{
 const lines=[
  'plot(request.security(syminfo.tickerid,"15",close))',
  'plot(request.security(symbol=syminfo.tickerid,timeframe="15",expression=close))',
  'plot(request.security(expression=close, timeframe="15",\n    symbol=syminfo.tickerid))',
  'plot(request.security(syminfo.tickerid, expression=close, timeframe="15"))',
  'plot(request.security(syminfo.tickerid, "15", expression=close))',
 ];
 const src=source(...lines),plots=run(src);
 assert.equal(Object.keys(T.prepare(src,bars,P,sec).externalSeries).length,1);
 assert.ok(plots.every(p=>p.length===24));
 plots.slice(1).forEach(p=>assert.deepEqual(p,plots[0]));
 assert.deepEqual(plots[0].slice(0,9),[null,null,103,103,103,106,106,106,109]);
 assert.deepEqual(run(src,bars.slice(0,8)).map(p=>p.slice()),plots.map(p=>p.slice(0,8)));
});

test('named merge modes preserve confirmed past tuples without lookahead leakage in a separate market',()=>{
 const src=source('[c,t] = request.security(lookahead=barmerge.lookahead_on,expression=[close[1],time[1]],gaps=barmerge.gaps_on,timeframe="15",symbol="OANDA:EURUSD")','plot(c)','plot(t)');
 assert.deepEqual(T.requirements(src,sec),[{symbol:'eurusd',sec:900}]);
 assert.throws(()=>run(src),/Load comparison candles for eurusd at 900 seconds/);
 const [close,time]=run(src,bars,{'eurusd:900':foreign});
 // Source period 2 is absent. Its predecessor becomes [1] when period 3 opens.
 assert.deepEqual(close.slice(0,15),[null,null,null,202,null,null,null,null,null,203,null,null,205,null,null]);
 assert.deepEqual(time.slice(0,15),[null,null,null,1000*from,null,null,null,null,null,1000*(from+900),null,null,1000*(from+2700),null,null]);
 const editor=T.runScript(src,bars,P,sec,{'eurusd:900':foreign},{market:'btcusd',scriptFirst:true,executionModel:'tradingview-ohlc'});
 assert.deepEqual(editor.plots.map(p=>p.v),[close,time]);
 assert.deepEqual(run(src,bars.slice(0,11),{'eurusd:900':foreign}),[close.slice(0,11),time.slice(0,11)]);
});

test('malformed, nonliteral, extra and duplicate bindings do not broaden supported data access',()=>{
 for(const args of [
   'symbol=syminfo.tickerid,timeframe="15",expression=close,expression=high',
   'syminfo.tickerid,timeframe="15","close"',
   'expression=close,symbol=syminfo.tickerid',
   'symbol=syminfo.tickerid,timeframe=myFrame,expression=close',
   'symbol=syminfo.tickerid,timeframe="15",expression=myValue',
   'symbol=syminfo.tickerid,timeframe="15",expression=close,currency="USD"',
   'symbol=syminfo.tickerid,timeframe="15",expression=close,ignore_invalid_symbol=true',
   'symbol=syminfo.tickerid,timeframe="15",expression=close,gaps=barmerge.lookahead_off',
   'symbol=syminfo.tickerid,timeframe="15",expression=close,lookahead=barmerge.lookahead_on',
   'symbol=syminfo.tickerid,timeframe="15",expression=request.security(syminfo.tickerid,"5",close)',
 ])assert.throws(()=>run(source('plot(request.security('+args+'))')),/supported market ID without lookahead|Lookahead requires an explicit|top-level input.timeframe/);
 assert.throws(()=>T.requirements(source('plot(request.security(expression=close,timeframe="15",symbol="NYSE:IBM"))'),sec),/No exact historical feed/);
});

test('browser global path calculates named security with the same closed-bar projection',()=>{
 const sandbox={};
 sandbox.window=sandbox;
 for(const asset of ['astraea-htf','ms-script'])
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/'+asset+'.js'),'utf8'),sandbox);
 const code=source('plot(request.security(timeframe="15",expression=ta.ema(close,3),symbol=syminfo.tickerid))');
 assert.deepEqual(JSON.parse(JSON.stringify(run(code,bars,undefined,sandbox.AstraeaHTF,sandbox.MS_SCRIPT))),run(code));
});
