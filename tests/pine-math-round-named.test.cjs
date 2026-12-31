'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[1.25,2.38,3.75,4.12,5.51].map((p,i)=>({time:1704067200+i*60,open:p,high:p,low:p,close:p}));
const run=(version,body,options={})=>MS.run('pine','//@version='+version+'\nindicator("Named rounding fixture")\n'+body,bars,{baseSec:60,...options});
const plots=r=>r.plots.map(p=>p.v);
// https://www.tradingview.com/pine-script-docs/faq/functions/#how-can-i-control-the-precision-of-values-used-in-my-calculations
test('Pine v5 and v6 round named, reordered and positional inputs equivalently',()=>{
 const script=['plot(math.round(precision=1,number=close))','plot(math.round(number=close[1],precision=1))',
  'plot(math.round(number=close))','plot(math.round(close,1))','plot(math.round(close,precision=1))'].join('\n');
 for(const version of [5,6])assert.deepEqual(plots(run(version,script)),[
  [1.3,2.4,3.8,4.1,5.5],[null,1.3,2.4,3.8,4.1],[1,2,4,4,6],[1.3,2.4,3.8,4.1,5.5],[1.3,2.4,3.8,4.1,5.5]
 ]);
});
test('Pine named tick rounding still requires known tick size and preserves na',()=>{
 const script=['plot(math.round_to_mintick(number=close))','plot(math.round_to_mintick(number=close[1]))',
  'plot(math.round_to_mintick(close))'].join('\n');
 assert.deepEqual(plots(run(6,script,{mintick:0.25})),[[1.25,2.5,3.75,4,5.5],[null,1.25,2.5,3.75,4],[1.25,2.5,3.75,4,5.5]]);
 assert.throws(()=>run(6,script),/Set verified minimum tick size/i);
});
test('decimal half ticks round consistently in math, labels and historical fills',()=>{
 for(const [digits,n] of [[1,1048576],[2,1398108],[3,1048576],[5,1048579],[8,1424015]]){
  const scale=10**digits,tick=1/scale;
  const prices=[.49999,.5,.50001,.5,.49999].map(f=>(n+f)/scale);
  const input=bars.map((b,i)=>({...b,open:prices[i],high:prices[i],low:prices[i],close:prices[i]}));
  const src=['//@version=6','strategy("Half tick",initial_capital=1000000)',
    'if bar_index==0','    strategy.entry("L",strategy.long,qty=3)',
    'if bar_index==3','    strategy.close("L")',
    'if bar_index==1','    alert(str.tostring(close,format.mintick))',
    'plot(math.round_to_mintick(close))','plot(strategy.netprofit)'].join('\n');
  const r=MS.run('pine',src,input,{baseSec:60,mintick:tick,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,quantityStep:1});
  assert.deepEqual(r.plots[0].v.map(v=>Math.round(v*scale)),[n,n+1,n+1,n+1,n]);
  assert.equal(r.historicalAlerts[0].message,((n+1)/scale).toFixed(digits));
  assert.deepEqual(r.strategy.trades.map(t=>[Math.round(t.entry*scale),Math.round(t.exit*scale)]),[[n+1,n]]);
  assert.equal(Math.round(r.plots[1].v.at(-1)*scale),-3);
 }
});
test('decimal precision rounds exact price midpoints without moving nearby prices across them',()=>{
 for(const [digits,n] of [[1,1311360],[2,1639122],[3,1024047],[5,1600758],[8,1000000],[9,1]]){
  const scale=10**digits;
  const input=[.49999,.5,.50001,.5,.49999].map((f,i)=>{
   const p=(n+f)/scale;
   return {time:i*60,open:p,high:p,low:p,close:p};
  });
  const expected=[n,n+1,n+1,n+1,n].map(x=>x/scale);
  const source=['//@version=6','indicator("Midpoint")','plot(math.round(precision='+digits+',number=close))',
    'plot(math.round(-close,'+digits+'))','plot(math.round_to_mintick(close))'].join('\n');
  const [positive,negative,ticks]=plots(MS.run('pine',source,input,{baseSec:60,mintick:1/scale}));
  assert.deepEqual(positive,expected,'precision '+digits);
  assert.deepEqual(negative,expected.map(x=>-x));
  assert.deepEqual(ticks.map(x=>Math.round(x*scale)),expected.map(x=>Math.round(x*scale)));
 }
});

test('a rounded limit on a midpoint does not fill a tick early',()=>{
 const source=['//@version=6','strategy("Precision")','if bar_index==0',
   '    strategy.entry("A",strategy.long,qty=3)',
   '    strategy.exit("X","A",limit=math.round(16391.225,2))','plot(strategy.netprofit)'].join('\n');
 const input=[16391,16391,16391.22,16391.23,16391.24].map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p}));
 const r=MS.run('pine',source,input,{baseSec:60,mintick:.01,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,quantityStep:1});
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,Math.round(t.exit*100),Math.round(t.pnl*100)]),[[1,3,1639123,69]]);
});
test('randomized rounding matches an integer ledger for decimal and scientific prices',()=>{
 let seed=127;
 for(const digits of [1,2,3,5,8,10]){
  const scale=10**digits;
  const samples=Array.from({length:120},(_,i)=>{
   seed=seed*16807%2147483647;
   return (i%2?-1:1)*((seed%90000000)*100+[49,50,51][i%3]);
  });
  const input=samples.map((v,i)=>{
   const p=v/(scale*100);
   return {time:i*60,open:p,high:p,low:p,close:p};
  });
  const r=MS.run('pine','//@version=6\nindicator("Decimal")\nplot(math.round(close,'+digits+'))',input,{baseSec:60});
  assert.deepEqual(r.plots[0].v,samples.map(v=>Math.sign(v)*Math.floor((Math.abs(v)+50)/100)/scale));
 }
});
