'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
const candles=(sec,count,start=0)=>Array.from({length:count},(_,i)=>({time:start+i*sec,open:100+i,high:101+i,low:99+i,close:100+i,volume:2}));
const run=(code,bars,sec,rows={})=>H.runScript('//@version=6\n'+code,bars,P,sec,rows,{market:'btcusd',scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,preserveOpenPositions:true});

test('main period remains the chart interval in higher-timeframe signals and reversals',()=>{
  const r=run([
    'strategy("Main chart")',
    '[main,local]=request.security("","5",[timeframe.main_period,timeframe.period])',
    'if main=="1" and local=="5" and bar_index==4',
    '    strategy.entry("L",strategy.long,qty=2)',
    'if main=="1" and bar_index==9',
    '    strategy.entry("S",strategy.short,qty=1)',
    'plot(strategy.position_size)'
  ].join('\n'),candles(60,15),60);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.qty,t.pnl]),[['L',5,10,2,10]]);
  assert.equal(r.plots[0].v.at(-1),-1);
});

test('lower-timeframe intrabars retain the main timeframe inside a tuple',()=>{
  const r=run('indicator("Lower")\n[m,l]=request.security_lower_tf("","1",[timeframe.in_seconds(timeframe.main_period),timeframe.multiplier])\nplot(array.first(m))\nplot(array.last(l))',
    candles(300,8),300,{'self:60':candles(60,40)});
  assert.deepEqual(r.plots.map(p=>p.v),[Array(8).fill(300),Array(8).fill(1)]);
});

test('equal-duration minute and daily requests preserve distinct timeframe identities',()=>{
  const r=run([
    'indicator("Units")',
    'a=request.security("","1440",timeframe.isminutes and timeframe.period=="1440" and timeframe.multiplier==1440)',
    'b=request.security("","1D",timeframe.isdaily and timeframe.period=="1D" and timeframe.multiplier==1)',
    'plot(a?1:0)','plot(b?1:0)'
  ].join('\n'),candles(3600,72),3600);
  assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[1,1]);
});

test('calendar-month request exposes its own unit while the chart stays daily',()=>{
  const r=run('indicator("Months")\n[m,w]=request.security("","M",[timeframe.ismonthly and timeframe.isdwm and not timeframe.isdaily and timeframe.period=="1M" and timeframe.multiplier==1,timeframe.main_period=="1D"])\nplot(m?1:0)\nplot(w?1:0)',
    candles(86400,92,Date.UTC(2025,0,1)/1000),86400);
  assert.deepEqual(r.plots.map(p=>p.v[30]),[1,1]);
});

test('lookahead checks retain the chart period and weekly or daily unit on every replay',()=>{
  const start=Date.UTC(2026,0,5)/1000;
  for(const [tf,flag] of [['1W','isweekly'],['7D','isdaily']]){
    const src='indicator("Units")\nx=request.security("","'+tf+'",timeframe.main_period=="60" and timeframe.'+flag+' and timeframe.period=="'+tf+'"?close[1]:na,lookahead=barmerge.lookahead_on)\nplot(x)';
    const r=run(src,candles(3600,336,start),3600);
    assert.equal(r.plots[0].v[168],267);
    assert.equal(r.plots[0].v[335],267);
  }
});
test('cross-symbol signals see the requested feed while main_tickerid stays on the chart',()=>{
  const r=run([
    'strategy("Cross market")',
    '[main,local,base]=request.security("OANDA:EURUSD","5",[syminfo.main_tickerid,syminfo.tickerid,syminfo.basecurrency])',
    'quote=request.security("OANDA:USDJPY","5",syminfo.currency)',
    'if bar_index==4 and main=="KRAKEN:BTCUSD" and local=="OANDA:EURUSD" and base=="EUR" and quote=="JPY"',
    '    strategy.entry("FX",strategy.long,qty=2)',
    'if bar_index==9 and syminfo.ticker=="BTCUSD"',
    '    strategy.close("FX")',
    'plot(strategy.position_size)'
  ].join('\n'),candles(60,15),60,{'eurusd:300':candles(300,5),'usdjpy:300':candles(300,5)});
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.qty,t.pnl]),[['FX',5,10,2,10]]);
});
test('lower-timeframe symbol metadata is local to the intrabar expression',()=>{
  const r=run('indicator("FX intrabars")\n[a,b]=request.security_lower_tf("OANDA:EURUSD","1",[syminfo.ticker,syminfo.main_tickerid])\nplot(array.first(a)=="EURUSD" and array.last(b)=="KRAKEN:BTCUSD" ? 1 : 0)',
    candles(300,8),300,{'eurusd:60':candles(60,40)});
  assert.deepEqual(r.plots[0].v,Array(8).fill(1));
});
test('lookahead replay retains feed identity when a chart supplies its own ticker ID',()=>{
  const r=H.runScript('//@version=6\nindicator("Replay identity")\n[a,b]=request.security("OANDA:EURUSD","5",[syminfo.tickerid,syminfo.main_tickerid],lookahead=barmerge.lookahead_on)\nplot(a=="OANDA:EURUSD" and b=="CUSTOM:BTCUSD" ? 1 : 0)',
    candles(60,40),P,60,{'eurusd:300':candles(300,8)},{market:'btcusd',syminfo:{ticker:'BTCUSD',tickerid:'CUSTOM:BTCUSD'}});
  assert.deepEqual(r.plots[0].v,Array(40).fill(1));
});
test('a crypto chart confirms FX and gold signals on their own New York four-hour boundaries',()=>{
  for(const [month,fxHour] of [[0,22],[6,21]]){
    const t=Date.UTC(2026,month,13,fxHour)/1000;
    const r=run([
      'strategy("Independent sessions")',
      'fx=request.security("OANDA:EURUSD","240",close)',
      'gold=request.security("OANDA:XAUUSD","240",close)',
      'if fx==103 and na(fx[1])','    strategy.entry("FX",strategy.long,qty=3)',
      'if gold==103 and na(gold[1])','    strategy.entry("Gold",strategy.short,qty=1)',
      'plot(fx)','plot(gold)'
    ].join('\n'),candles(3600,13,t),3600,{'eurusd:3600':candles(3600,12,t),'xau:3600':candles(3600,12,t+3600)});
    assert.deepEqual(r.plots[0].v.slice(0,8),[null,null,null,103,103,103,103,107]);
    assert.deepEqual(r.plots[1].v.slice(0,9),[null,null,null,null,103,103,103,103,107]);
    assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.qty,t.pnl]),[['FX',4,5,3,3]]);
  }
});
test('a cross-symbol weekly FX candle confirms on Friday even when the main market trades weekends',()=>{
  const sunday=Date.UTC(2026,0,11,22)/1000,friday=sunday+5*86400;
  const r=run('indicator("FX week")\nplot(request.security("OANDA:EURUSD","1W",close))',
    candles(3600,7,friday-3*3600),3600,{'eurusd:604800':candles(604800,5,sunday-2*604800)});
  assert.deepEqual(r.plots[0].v,[101,101,102,102,102,102,102]);
});
test('symbol-local hours use the requested timezone without shifting the chart clock',()=>{
  const t=Date.UTC(2026,0,13,22)/1000;
  const r=run('indicator("FX clock")\nplot(request.security("OANDA:EURUSD","60",hour(time)))\nplot(hour(time))',
    candles(3600,5,t),3600,{'eurusd:3600':candles(3600,5,t)});
  assert.deepEqual(r.plots.map(p=>p.v),[[17,18,19,20,21],[22,23,0,1,2]]);
});
test('seven-minute candles reset at midnight and the short final bar can trigger an entry',()=>{
  const midnight=Date.UTC(2026,0,14)/1000;
  const r=run([
    'strategy("Seven minutes")',
    '[start,finish,last]=request.security("","7",[time,time_close,close])',
    'if finish-start==5*60000 and last==111 and strategy.position_size==0',
    '    strategy.entry("Rollover",strategy.long,qty=2)',
    'if bar_index==14','    strategy.close_all()',
    'plot(time("7"))','plot(time_close("7"))','plot(timeframe.change("7")?1:0)','plot(last)'
  ].join('\n'),candles(60,22,midnight-12*60),60);
  const minutes=p=>p.v.map(t=>(t/1000-midnight)/60);
  assert.deepEqual(minutes(r.plots[0]).slice(6,14),[-12,-5,-5,-5,-5,-5,0,0]);
  assert.deepEqual(minutes(r.plots[1]).slice(6,14),[-5,0,0,0,0,0,7,7]);
  assert.deepEqual(r.plots[2].v.slice(6,14),[0,1,0,0,0,0,1,0]);
  assert.deepEqual(r.plots[3].v.slice(10,13),[106,111,111]);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.qty,t.pnl]),[['Rollover',12,15,2,6]]);
});

test('five-hour FX requests restart at the New York open in winter and summer',()=>{
  for(const [month,hour] of [[0,22],[6,21]]){
    const session=Date.UTC(2026,month,14,hour)/1000;
    const r=run('indicator("FX close")\nplot(request.security("OANDA:EURUSD","300",close))',
      candles(3600,16,session-9*3600),3600,{'eurusd:3600':candles(3600,16,session-9*3600)});
    assert.deepEqual(r.plots[0].v.slice(4,14),[104,104,104,104,108,108,108,108,108,113]);
  }
});
test('irregular intraday periods stay inside their UTC trading day',()=>{
  let seed=812;
  const start=Date.UTC(2026,1,1)/1000;
  for(let i=0;i<36;i++){
    seed=seed*16807%2147483647;
    const minutes=2+seed%1438;
    const data=candles(60,12,start+i*86400-360);
    const r=run('indicator("Day boundary")\nplot(time("'+minutes+'"))\nplot(time_close("'+minutes+'"))',data,60);
    for(const [j,b] of data.entries()){
      const day=Math.floor(b.time/86400)*86400;
      const slot=Math.floor((b.time-day)/60/minutes);
      assert.equal(r.plots[0].v[j],(day+slot*minutes*60)*1000);
      assert.equal(r.plots[1].v[j],(day+Math.min(1440,(slot+1)*minutes)*60)*1000);
    }
  }
});

for(const [market,dayOpen,frame] of [['equity fixture',9.5,60],['eurusd',17,45],['btcusd',0,45]]){
 test('intraday slots follow the supplied session for '+market,()=>{
  for(const version of [5,6])for(const [month,offset] of [[0,5],[6,4]]){
   const start=Date.UTC(2026,month,14)/1000+(dayOpen?dayOpen+offset:0)*3600;
   const opts={market,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,preserveOpenPositions:true};
   if(dayOpen===9.5)opts.syminfo={dayOpen,timezone:'America/New_York',type:'stock',ticker:'TEST',tickerid:'TEST'};
   const code=['//@version='+version,'strategy("Session slots")',
    'c=request.security("","'+frame+'",close,gaps=barmerge.gaps_on)',
    'prev=request.security("","'+frame+'",close[1],lookahead=barmerge.lookahead_on)',
    'if not na(c) and strategy.closedtrades==0','    strategy.entry("L",strategy.long,qty=2)',
    'if bar_index==5','    strategy.close_all()',
    'plot(time("'+frame+'"))','plot(time_close("'+frame+'"))','plot(c)','plot(prev)','plot(timeframe.change("'+frame+'")?1:0)'].join('\n');
   const n=frame/15,r=H.runScript(code,candles(900,10,start),P,900,{},opts);
   for(let i=0;i<10;i++){
    const slot=Math.floor(i/n);
    assert.deepEqual(r.plots.slice(0,4).map(p=>p.v[i]),[(start+slot*frame*60)*1000,(start+(slot+1)*frame*60)*1000,(i+1)%n?null:100+i,slot?99+slot*n:null]);
    if(i)assert.equal(r.plots[4].v[i],i%n?0:1);
   }
   assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.pnl]),[[n,6,(6-n)*2]]);
  }
 });
}
