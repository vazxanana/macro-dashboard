'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:i*60,open:100+i*4,high:102+i*4,low:99+i*4,close:101+i*4}));
test('true range handles missing previous close explicitly without changing ATR seed',()=>{
 const p=MS.run('pine','//@version=6\nindicator("TR")\nplot(ta.tr)\nplot(ta.tr(false))\nplot(ta.tr(true))\nplot(ta.atr(2))',B).plots.map(x=>x.v);
 assert.deepEqual(p[0],[null,5,5,5,5,5]);assert.deepEqual(p[1],p[0]);assert.deepEqual(p[2],[3,5,5,5,5,5]);assert.deepEqual(p[3],[null,4,4.5,4.75,4.875,4.9375]);
});
test('math.sum skips missing observations and historical last-confirmed state is explicit',()=>{
 const p=MS.run('pine','//@version=6\nindicator("Sum")\ns = bar_index % 2 == 0 ? close : na\nplot(math.sum(s,2))\nplot(barstate.islastconfirmedhistory ? 1 : 0)',B).plots.map(x=>x.v);
 assert.deepEqual(p[0],[null,null,210,210,226,226]);assert.deepEqual(p[1],[0,0,0,0,0,1]);
});
const study=(code,bars,opts={})=>MS.run('pine','//@version=6\nindicator("Anchors")\n'+code,bars,opts).plots.map(p=>p.v);
const weighted=B.map((b,i)=>({...b,close:[1,10,14,1000,16,30][i],volume:[9,1,3,0,2,1][i]}));
test('VWAP waits for an anchor and returns volume-weighted deviation bands',()=>{
 const [avg,hi,lo]=study('[v,h,l] = ta.vwap(close, bar_index == 1 or bar_index == 5, 2)\nplot(v)\nplot(h)\nplot(l)',weighted);
 assert.deepEqual(avg,[null,10,13,13,14,30]);
 assert.equal(hi[0],null);assert.equal(lo[5],30);
 assert.ok(Math.abs(hi[2]-13-2*Math.sqrt(3))<1e-10);
 assert.ok(Math.abs(lo[2]-13+2*Math.sqrt(3))<1e-10);
});
test('explicit VWAP reset is independent of midnight, empty volume and other call sites',()=>{
 const bars=weighted.map((b,i)=>({...b,time:86280+i*60,volume:i===0?0:b.volume}));
 const [a,b]=study('plot(ta.vwap(source=close,anchor=bar_index==0))\nplot(ta.vwap(close))',bars);
 assert.deepEqual(a.slice(0,4),[null,10,13,13]);assert.deepEqual(b.slice(0,4),[null,10,14,14]);
});
test('calendar and intraday anchors handle gaps and local dates',()=>{
 const bars=B.map((b,i)=>({...b,time:Date.UTC(2024,2,31,23,58)/1000+[0,60,120,180,360,7200][i]}));
 const [d,w,m,t]=study(['D','1W','3M','5'].map(f=>'plot(timeframe.change("'+f+'") ? 1 : 0)').join('\n'),bars);
 for(const x of [d,w,m,t])assert.deepEqual(x,[1,0,1,0,0,x===t?1:0]);
 assert.deepEqual(study('plot(timeframe.change("1D") ? 1 : 0)',bars,{timezone:'America/New_York'})[0],[1,0,0,0,0,0]);
 assert.throws(()=>study('plot(timeframe.change("1H") ? 1 : 0)',bars),/Unsupported/);
});
test('boolean change detects both transitions and numeric change preserves sign',()=>{
 const [a,b]=study('plot(ta.change(bar_index >= 2 and bar_index < 4) ? 1 : 0)\nplot(ta.change(close))',weighted);
 assert.deepEqual(a,[0,0,1,0,1,0]);assert.deepEqual(b,[null,9,4,986,-984,14]);
});
test('Astraea allows reported chart volume only, with missing data rejected before execution',()=>{
 const H=require('../assets/astraea-htf');
 const code='indicator("Volume")\nplot(ta.vwap(close,bar_index == 0))\nplot(volume)\nplot(ta.vwma(close,2))';
 assert.deepEqual(H.requirements(code,60),[]);
 assert.throws(()=>H.prepare(code,B,MS,60),/Volume data/);
 for(const volume of [-1,undefined,NaN])assert.throws(()=>H.prepare(code,[...weighted,{...B[5],volume}],MS,60),/Volume data/);
 assert.throws(()=>H.prepare(code,B.map(b=>({...b,volume:0})),MS,60),/Volume data/);
 const x=H.prepare(code,weighted,MS,60);
 const v=MS.run('pine',x.source,x.bars).plots.map(p=>p.v);
 assert.deepEqual(v[1],[9,1,3,0,2,1]);assert.equal(v[2][3],14);assert.equal(v[2][4],16);
});

// First-sample EMA and MACD
{
const HTF=require('../assets/astraea-htf.js');
const candles=values=>values.map((close,i)=>({time:i*60,open:close,high:close,low:close,close}));
const run=code=>MS.run('pine','//@version=6\nindicator("seed")\n'+code,candles([2,4,8,16,32,64])).plots.map(p=>p.v);
test('Pine EMA and RMA both start as the average of their first values',()=>{
  const [ema,rma,cross]=run('plot(ta.ema(close,3))\nplot(ta.rma(close,3))\nplot(ta.crossover(close,ta.ema(close,3)))');
  assert.deepEqual(ema.slice(0,2),[null,null]);
  [14/3,31/3,127/6,511/12].forEach((want,i)=>assert.ok(Math.abs(ema[i+2]-want)<1e-12));
  assert.deepEqual(rma.slice(0,3),[null,null,14/3]);
  // the average exists from the third candle and the price is already above it
  assert.deepEqual(cross,[0,0,0,0,0,0]);
});
test('leading and interior missing values do not become zero samples',()=>{
  const [ema]=run('plot(ta.ema(bar_index == 0 or bar_index == 3 ? na : close,3))');
  assert.deepEqual(ema.slice(0,4),[null,null,null,null]);
  [44/3,118/3].forEach((want,i)=>assert.ok(Math.abs(ema[i+4]-want)<1e-12));
});
test('MACD starts with its slow average and the signal after its own length',()=>{
  const [macd,signal,hist]=run('[m,s,h] = ta.macd(close,1,3,3)\nplot(m)\nplot(s)\nplot(h)');
  const eps=(a,b)=>b===null?assert.equal(a,null):assert.ok(Math.abs(a-b)<1e-12,a+" "+b);
  [null,null,10/3,17/3,65/6].forEach((want,i)=>eps(macd[i],want));
  [null,null,null,null,119/18].forEach((want,i)=>{eps(signal[i],want);eps(hist[i],want===null?null:65/6-want);});
});
test('higher timeframe EMA becomes available only at the first completed bucket',()=>{
  const bars=candles([1,2,3,4,5,8,10,16,20,32]);
  const p=HTF.prepare('indicator("higher")\nplot(request.security(syminfo.tickerid,"2",ta.ema(close,3)))',bars,MS,60);
  const got=MS.run('pine',p.source,bars,{externalSeries:p.externalSeries}).plots[0].v;
  [null,null,null,null,null,14/3,14/3,31/3,31/3,127/6].forEach((want,i)=>want===null?assert.equal(got[i],null):assert.ok(Math.abs(got[i]-want)<1e-12));
});
test('5000 bars of reversals preserve one EMA sample and four historical ticks per subsequent bar',()=>{
  const bars=Array.from({length:5000},(_,i)=>({time:i*60,open:100,high:106,low:90,close:101+i%4}));
  const src=`//@version=6
strategy("reversal endurance",calc_on_order_fills=true)
varip int ticks=0
ticks += 1
if strategy.position_size <= 0
    strategy.entry("L",strategy.long)
else
    strategy.entry("S",strategy.short)
plot(ticks)
plot(ta.ema(close, 10))
plot(ta.cum(1))`;
  const r=MS.run('pine',src,bars,{baseSec:60,mintick:1,pointValue:1,executionModel:'tradingview-ohlc',scriptFirst:true});
  // The final synthetic marking trade is outside the Pine fill window.
  assert.equal(r.strategy.trades.at(-1).why,'end');
  assert.equal(r.strategy.trades.length,9001);
  assert.equal(r.strategy.trimmedTrades.length,r.strategy.firstClosedIndex);
  assert.equal(r.strategy.firstClosedIndex+r.strategy.trades.length,19996);
  let ema=0;
  for(let i=0;i<bars.length;i++){
    if(i<10)ema+=bars[i].close/10;else ema+=(bars[i].close-ema)*2/11;
    assert.equal(r.plots[0].v[i],1+4*i);
    if(i<9)assert.equal(r.plots[1].v[i],null);else assert.ok(Math.abs(r.plots[1].v[i]-ema)<1e-10,'EMA at '+i);
    assert.equal(r.plots[2].v[i],i+1);
  }
});
}
