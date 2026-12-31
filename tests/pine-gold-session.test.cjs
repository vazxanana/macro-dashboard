'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const options={market:'xau',syminfo:{...H.syminfoOf('xau'),prefix:'FUSIONMARKETS',tickerid:'FUSIONMARKETS:XAUUSD',main_tickerid:'FUSIONMARKETS:XAUUSD'},
  mintick:.01,pointValue:1,quantityStep:.1,scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true};
const run=(src,bars)=>H.runScript('//@version=6\n'+src,bars,P,14400,{},options);

// Manually observed in TradingView Data Window, FUSIONMARKETS:XAUUSD, 4h UTC.
// Volumes are rounded display values in thousands. Compare to displayed cents only.
test('gold session VWAP stays anchored across midnight UTC, including both deviation bands',()=>{
  const rows=[
    [3625.28,3635.20,3606.68,3634.67,84.20,3625.52,3625.52,3625.52],
    [3634.50,3661.67,3625.70,3653.51,77.24,3635.78,3646.49,3625.06],
    [3653.52,3662.55,3642.92,3646.87,60.98,3639.89,3651.21,3628.57],
    [3646.86,3649.41,3631.06,3640.77,76.71,3640.02,3649.79,3630.26],
    [3640.77,3648.79,3627.38,3637.01,72.76,3639.57,3648.38,3630.77]
  ];
  const bars=rows.map(([open,high,low,close,k],i)=>({
    time:Date.UTC(2026,11,23,23+4*i)/1000,open,high,low,close,volume:k*1000
  }));
  const r=run('indicator("Gold")\n[m,u,l]=ta.vwap(hlc3,timeframe.change("1D"),1)\nplot(m)\nplot(u)\nplot(l)\nplot(ta.vwap)\nplot(ta.vwap(hlc3))',bars);
  for(const [i,row] of rows.entries()){
    for(const [p,column] of [5,6,7,5,5].entries())
      assert.equal(+r.plots[p].v[i].toFixed(2),row[column],'bar '+i+' plot '+p);
  }
});

test('gold session reset follows New York daylight time while explicit anchors span the session',()=>{
  for(const [month,hour] of [[0,23],[6,22]]){
    const bars=[10,20,30,40,50].map((x,i)=>({open:x,high:x,low:x,close:x,volume:1,time:Date.UTC(2026,month,14,hour+4*(i-1))/1000}));
    const r=run('indicator("Session")\nplot(ta.vwap(close))\nplot(ta.vwap(close,bar_index==0))',bars);
    assert.deepEqual(r.plots[0].v,[10,20,25,30,35]);
    assert.deepEqual(r.plots[1].v,[10,15,20,25,30]);
  }
});

// TradingView Bollinger Bands strategy (20,2) trades 292/293. Replay observed
// sizes and execution prices on sparse, constructed bars. No signal inference.
test('gold short reversal realizes the reported P/L and starts with zero open P/L',()=>{
  const bars=[[3,19,3730],[3,23,3734.97],[11,7,3731],[11,11,3728.36],[24,15,3637.01]]
    .map(([d,h,p])=>({time:Date.UTC(2026,11,d,h)/1000,open:p,high:p,low:p,close:p,volume:1}));
  const r=run('strategy("Reversal",initial_capital=100000)\nif bar_index==0\n    strategy.entry("BBandSE",strategy.short,qty=12.8)\nif bar_index==2\n    strategy.entry("BBandLE",strategy.long,qty=13.9)\nplot(strategy.position_size)\nplot(strategy.openprofit)\nplot(strategy.openprofit_percent)',bars);
  const [trade]=r.strategy.trades;
  assert.deepEqual([trade.id,trade.exitId,trade.t0,trade.t1,trade.qty,+trade.pnl.toFixed(2)],['BBandSE','BBandLE',bars[1].time,bars[3].time,12.8,84.61]);
  assert.deepEqual(r.plots[0].v,[0,-12.8,-12.8,13.9,13.9]);
  assert.equal(r.plots[1].v[3],0);
  assert.equal(r.plots[2].v[3],0);
  assert.equal(run('strategy("Flat mark",initial_capital=100000)\nif bar_index==0\n    strategy.entry("S",strategy.short,qty=12.8)\nif bar_index==2\n    strategy.entry("L",strategy.long,qty=13.9)',[...bars.slice(0,4),{...bars[3],time:bars[4].time}]).strategy.terminal.openProfit,0);
  assert.ok(Math.abs(r.strategy.terminal.openProfit-(-1269.77))<.005001);
});

// Optional real-feed timing check. The local 15m CSV is not redistributed.
// Its prices differ from Fusion Markets. Do not use it as a fill-price oracle.
function goldBars(){
  const csv=require('node:fs').readFileSync(process.env.PINE_GOLD_CSV);
  assert.equal(require('node:crypto').createHash('sha256').update(csv).digest('hex'),
    '37d518efb46397d63d2b1d879c0eecd33586e563514f2dd1919f89cb5a4277f2','Expected the Nov–Dec 2026 XAUUSD 15m sample');
  const bars=[];
  for(const line of csv.toString().trim().split(/\r?\n/).slice(1)){
    const [stamp,...fields]=line.split(',');
    const [open,high,low,close,volume]=fields.map(Number);
    // This winter sample uses a 23:00 UTC session start.
    const t=Date.parse(stamp.replace(' ','T')+'Z')/1000;
    const time=Math.floor((t+3600)/14400)*14400-3600;
    const last=bars.at(-1);
    if(!last||last.time!==time)bars.push({time,open,high,low,close,volume});
    else{
      last.high=Math.max(last.high,high);
      last.low=Math.min(last.low,low);
      last.close=close;
      last.volume+=volume;
    }
  }
  assert.equal(bars.length,122);
  return bars;
}

if(process.env.PINE_GOLD_CSV) test('gold Bollinger re-entry signal dates match TradingView trade 292',()=>{
  const bars=goldBars();
  const source='//@version=6\n'+[
    'strategy("Band re-entry",initial_capital=100000)',
    '[basis,upper,lower]=ta.bb(close,20,2)',
    'if ta.crossover(close,lower)',
    '    strategy.entry("L",strategy.long,stop=lower)',
    'else',
    '    strategy.cancel("L")',
    'if ta.crossunder(close,upper)',
    '    strategy.entry("S",strategy.short,stop=upper)',
    'else',
    '    strategy.cancel("S")',
    'plot(strategy.position_size)'
  ].join('\n');
  const r=H.runScript(source,bars,P,14400,{},{market:'xau',mintick:.001,pointValue:1,quantityStep:.01,
    scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
  const short=r.strategy.trades.find(x=>x.id==='S'&&x.t0===Date.UTC(2026,11,3,23)/1000);
  assert.ok(short);
  assert.equal(short.t1,Date.UTC(2026,11,11,11)/1000);
  assert.equal(short.exitId,'L');
  assert.equal(r.plots[0].v[short.j],1);
});

// Independent feed. Compare signal times only, since the broker prices differ.
if(process.env.PINE_GOLD_CSV) test('gold Supertrend and Channel Breakout reversals match TradingView times',()=>{
  const bars=goldBars();
  function run(lines){
    const source=['//@version=6','strategy("Check",initial_capital=100000)',...lines,'plot(strategy.position_size)'].join('\n');
    return H.runScript(source,bars,P,14400,{},{market:'xau',mintick:.001,pointValue:1,quantityStep:.01,
      scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true}).strategy;
  }
  const trend=run([
    '[band,d]=ta.supertrend(3,10)',
    'if ta.change(d)<0',
    '    strategy.entry("L",strategy.long)',
    'if ta.change(d)>0',
    '    strategy.entry("S",strategy.short)'
  ]);
  const channel=run([
    'u=ta.highest(high,5)',
    'l=ta.lowest(low,5)',
    'if bar_index>=5',
    '    strategy.entry("L",strategy.long,stop=u+syminfo.mintick)',
    '    strategy.entry("S",strategy.short,stop=l-syminfo.mintick)'
  ]);
  function reversal(strategy,id,start,end){
    const t=strategy.trades.find(x=>x.id===id&&x.t0===start/1000);
    assert.ok(t);
    assert.equal(t.t1,end/1000);
    assert.equal(t.exitId,id==='L'?'S':'L');
  }
  reversal(trend,'L',Date.UTC(2026,10,27,7),Date.UTC(2026,11,10,23));
  reversal(channel,'L',Date.UTC(2026,11,15,11),Date.UTC(2026,11,15,23));
  reversal(channel,'S',Date.UTC(2026,11,15,23),Date.UTC(2026,11,17,7));
});
