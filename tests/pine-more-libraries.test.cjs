'use strict';
// Libraries by name (24 Dec 2026): the site's own versions of well-known ones, and sources a member saved as scripts.
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js');
const B=Array.from({length:300},(_,i)=>{const c=100+10*Math.sin(i/9)+i/50,o=100+10*Math.sin((i-1)/9)+(i-1)/50;return {time:Date.UTC(2024,0,1)/1000+i*3600,open:o,high:Math.max(o,c)+1,low:Math.min(o,c)-1,close:c,volume:100+i%7};});
const run=(code,opts={})=>H.runScript(code,B,M,3600,{}, {scriptFirst:true,executionModel:'tradingview-ohlc',market:'btcusd',mintick:.01,...opts});
const lasts=r=>r.plots.map(p=>p.v.at(-1)),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9*Math.max(1,Math.abs(b)),a+' '+b),C=B.map(b=>b.close);
test('an untyped function input keeps its past, also when it is read inside an if',()=>{
  const v=lasts(run('//@version=5\nindicator("t")\nf(source,n)=>\n    if not barstate.islast\n        float(na)\n    else\n        t=0.0\n        for i=0 to n-1\n            t+=source[i]\n        t\nplot(f(close,20))'));
  near(v[0],C.slice(-20).reduce((a,b)=>a+b));
});
test('the old tickerid() call names a market',()=>{
  assert.equal(lasts(run('//@version=3\nstudy("t")\na=tickerid(syminfo.prefix, ticker)\nplot(security(a,period,close))'))[0],C.at(-1));
});
test('KernelFunctions: weighted averages of the latest candles',()=>{
  const v=lasts(run('//@version=5\nindicator("t")\nimport jdehorty/KernelFunctions/2 as k\nplot(k.rationalQuadratic(close,8,8.0,25))\nplot(k.gaussian(close,6,25))\nplot(k.periodic(close,8,20,25))\nplot(k.locallyPeriodic(close,8,20,25))'));
  const g=(i,l)=>Math.exp(-i*i/(2*l*l)),p=i=>Math.exp(-2*Math.sin(Math.PI*i/20)**2/64);
  [i=>(1+i*i/(2*8*64))**-8,i=>g(i,6),p,i=>p(i)*g(i,8)].forEach((w,n)=>{let a=0,b=0;for(let i=0;i<=26;i++){a+=C.at(-1-i)*w(i);b+=w(i);}near(v[n],a/b);});
});
test('Strategy: levels from the entry price, exits in percent, both signatures',()=>{
  for(const [v,call] of [[3,'s.exitPercent("x",1,2,when=strategy.position_size>0)'],[5,'s.exitPercent("x",1,2)']]){
    const r=run(`//@version=5\nstrategy("t",overlay=true)\nimport TradingView/Strategy/${v} as s\nif ta.crossover(close,ta.sma(close,12))\n    strategy.entry("L",strategy.long)\n${call}\nplot(s.ticksToStopLevel(100)-strategy.position_avg_price)\nplot(s.percentToPrice(50,close))\nplot(s.priceToTicks(2))`);
    assert.ok(r.strategy.trades.length>2);near(lasts(r)[1],C.at(-1)/2);near(lasts(r)[2],200);
    const open=r.plots[0].v.filter(x=>x!==null);assert.ok(open.length&&open.every(x=>Math.abs(x+1)<1e-6),'a long position has its stop below the entry');
  }
});
test('RiskMetrics: one return a finished month, then the ratio',()=>{
  const D=Array.from({length:200},(_,i)=>({time:Date.UTC(2024,0,1+i)/1000,open:100,high:100,low:100,close:100,volume:1}));
  const r=H.runScript('//@version=6\nindicator("t")\nimport TradingView/RiskMetrics/3 as rm\nx=rm.getPeriodicReturns(dayofmonth==10?float(month):0.0,36)\nplot(x.size())\nplot(x.size()>0?x.first():na)\nplot(x.size()>0?x.last():na)\nplot(x.sharpeRatio(0))',D,M,86400,{}, {scriptFirst:true,market:'btcusd'});
  const v=lasts(r),n=v[0],xs=Array.from({length:n},(_,i)=>i+1),avg=xs.reduce((a,b)=>a+b)/n;
  assert.equal(n,6);near(v[1],1);near(v[2],6);near(v[3],avg/Math.sqrt(xs.reduce((a,x)=>a+(x-avg)**2,0)/n));
});
test('MLExtensions, Strings, ZenLibrary, lower_tf',()=>{
  const v=lasts(run('//@version=5\nindicator("t")\nimport jdehorty/MLExtensions/2 as ml\nimport PineCoders/Strings/2 as s\nimport ZenAndTheArtOfTrading/ZenLibrary/9 as zen\nimport PineCoders/lower_tf/4 as low\nplot(ml.tanh(0.5))\nplot(ml.rescale(5,0,10,0,1))\nplot(s.leftOf("a:b:c",":",1)=="a:b" and s.rightOf("a:b:c",":")=="b:c" and s.rightOf("a",":")==""?1:0)\nplot(zen.barsAboveMA(10,ta.sma(close,5)))\nplot(low.ltf("c","a","b","c","d","e","f","g","h","i","j")=="1" and low.ltf("f","a","b","c","d","e","f","g","h","i","j")=="5"?1:0)'));
  const sma=k=>C.slice(k-4,k+1).reduce((a,b)=>a+b)/5;let above=0;for(let i=1;i<=10;i++)if(C[299-i]>sma(299-i))above++;
  near(v[0],Math.tanh(.5));near(v[1],.5);assert.equal(v[2],1);assert.equal(v[3],above);assert.equal(v[4],1);
});
test('a function our version lacks stops the script only when it is reached, and says what to do',()=>{
  const code=k=>`//@version=5\nindicator("t")\nimport loxx/loxxexpandedsourcetypes/4\nx=switch "${k}"\n    "plain" => loxxexpandedsourcetypes.rclose()\n    "better" => loxxexpandedsourcetypes.habclose("AMA",2,30,7,2)\n    => close\nplot(x)`;
  assert.equal(lasts(run(code('plain')))[0],C.at(-1));
  assert.throws(()=>run(code('better')),/habclose is not in this site’s own version of loxx\/loxxexpandedsourcetypes\/4\. Open that library/);
});
test('a library saved as a script serves an import by name, demo code and all',()=>{
  const inner='//@version=5\nlibrary("Inner")\nexport twice(float x) => x*2',mine='//@version=5\n// a header\n//@description mine\nlibrary("Mine", overlay = true)\nimport me/Inner/1 as inner\nint K = 3\nstring T = "x"\n//@function f\nexport f(float x) => inner.twice(x)+K\n// demo\nlen = input.int(5, "Len")\nvar table t = table.new(position.top_right,1,1)\nx = f(close)\n[a,b] = ta.supertrend(3,10)\nif barstate.islast\n    table.cell(t,0,0,str.tostring(x))\nplot(x)';
  const script='//@version=5\nindicator("t")\nimport someone/Mine/12 as m\nplot(m.f(close))';
  assert.throws(()=>run(script),/someone\/Mine\/12 needs that library’s source/);
  const librarySources=H.savedLibraries(script,['//@version=5\nindicator("no")',mine,inner]);
  assert.deepEqual(Object.keys(librarySources),['someone/Mine/12','me/Inner/1']);
  near(lasts(run(script,{librarySources}))[0],C.at(-1)*2+3);
  const over='//@version=5\nindicator("t")\nimport PineCoders/Strings/2 as s\nplot(s.leftOf("a",":")=="mine"?1:0)';
  assert.equal(lasts(run(over,{librarySources:H.savedLibraries(over,['//@version=5\nlibrary("Strings")\nexport leftOf(string a, string b) => "mine"'])}))[0],1,'a saved source wins over the site’s own version');
});
