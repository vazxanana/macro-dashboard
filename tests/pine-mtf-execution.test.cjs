'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const options={market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,quantityStep:.1,mintick:.01,preserveOpenPositions:true};
const utc=(day,hour)=>Date.UTC(2026,11,day,hour)/1000;
const candle=(time,open,high=open,low=open,close=open)=>({time,open,high,low,close,volume:10});
const run=(code,bars,rows={},sec=14400)=>H.runScript('//@version=6\n'+code,bars,P,sec,rows,options);
const money=n=>+n.toFixed(2);

// Manually observed on FUSIONMARKETS:XAUUSD 4h. TradingView Pivot Points
// Standard, Traditional/Auto. Completed weekly OHLC from the 1W Data Window.
test('previous weekly HLC projects the same P and R1 into each new gold session',()=>{
  const weeks=[candle(utc(6,23),3787.49,3854.34,3641.49,3731.28),
    candle(utc(13,23),3731.33,3747.71,3613.50,3657.48),
    candle(utc(20,23),3659.42,3690.08,3567.69,3637.01)];
  // Extra rows allow the history offset to run without using future HLC.
  const rows=[candle(utc(-1,23),3700),...weeks,candle(utc(27,23),3600)];
  const chart=[utc(20,23),utc(21,3),utc(22,7),utc(23,19),utc(27,23),utc(28,3)].map(t=>candle(t,3650));
  const r=run('indicator("Weekly pivots")\n[h,l,c]=request.security(syminfo.tickerid,"W",[high[1],low[1],close[1]],lookahead=barmerge.lookahead_on)\np=(h+l+c)/3\nplot(p)\nplot(2*p-l)',chart,{'self:604800':rows});
  assert.deepEqual(r.plots[0].v.map(money),[3672.90,3672.90,3672.90,3672.90,3631.59,3631.59]);
  assert.deepEqual(r.plots[1].v.map(money),[3732.29,3732.29,3732.29,3732.29,3695.50,3695.50]);
});

// Reported Channel breakout (5) trades 860/861. Match the short stop,
// intrabar high and exit using a constructed account balance and sparse bars.
// Intermediate flat rows are placeholders, not an export of the whole feed.
test('short entry, intrabar margin call and subsequent reversal reconcile to the cent',()=>{
  const bars=[candle(utc(22,3),3610.63,3627.77,3591.08,3592.95),
    candle(utc(22,7),3593.34,3604.47,3582.74,3589.30),
    candle(utc(22,11),3590),candle(utc(23,15),3606.65),
    candle(utc(23,19),3606.76,3626.20,3604.65,3625.69)];
  const r=run('strategy("Breakout", initial_capital=147400, margin_short=100, margin_long=100)\nif bar_index==0\n    strategy.entry("S",strategy.short,qty=41,stop=low-syminfo.mintick)\nif bar_index==3\n    strategy.entry("L",strategy.long,qty=1,stop=3613.50)\nplot(strategy.position_size)\nplot(strategy.netprofit)',bars);
  assert.deepEqual(r.strategy.trades.map(t=>[t.why,t.i,t.j,money(t.entry),money(t.exit),money(t.qty),money(t.pnl)]),
    [['margin',1,1,3591.07,3604.47,.8,-10.72],['reverse',1,4,3591.07,3613.50,40.2,-901.69]]);
  assert.deepEqual(r.plots[0].v.map(money),[0,-40.2,-40.2,-40.2,1]);
  assert.equal(money(r.plots[1].v.at(-1)),-912.41);
});

// TradingView Supertrend (10,3) orders 139–141. Only executions are replayed.
test('three consecutive Supertrend reversal fills match size, price and net change',()=>{
  const times=[Date.UTC(2026,10,4,7),Date.UTC(2026,10,11,19),Date.UTC(2026,10,27,7),Date.UTC(2026,11,10,23)].map(x=>x/1000);
  const fills=[4027.31,3987.24,3654.56,3683.96];
  const bars=[candle(times[0]-14400,4000),...fills.map((p,i)=>candle(times[i],p))];
  const r=run('strategy("Supertrend fill replay",initial_capital=100000)\n'+[4.2,-4.2,4.7,-4.6].map((q,i)=>
    'if bar_index=='+i+'\n    strategy.entry("E'+i+'",strategy.'+(q<0?'short':'long')+',qty='+Math.abs(q)+')').join('\n')+'\nplot(strategy.netprofit)',bars);
  assert.deepEqual(r.strategy.trades.map(t=>money(t.pnl)),[-168.29,1397.26,138.18]);
  r.strategy.trades.forEach((t,i)=>assert.deepEqual([t.t0,t.t1,money(t.entry),money(t.exit)],[times[i],times[i+1],fills[i],fills[i+1]]));
  // Accumulate raw P/L before rounding. The three individually rounded rows sum one cent higher.
  assert.equal(money(r.plots[0].v.at(-1)),1367.14);
});

test('a protective stop reached before the adverse extreme prevents a margin call',()=>{
  const bars=[candle(0,100),candle(60,100,102,55,99),...[120,180,240].map(t=>candle(t,100))];
  const strategy='strategy("Collateral",initial_capital=1000,margin_long=25)\nif bar_index==0\n    strategy.entry("L",strategy.long,qty=20)\n';
  const stopped=run(strategy+'    strategy.exit("X","L",stop=80)',bars,{},60);
  assert.deepEqual(stopped.strategy.trades.map(t=>[t.why,t.qty,t.exit]),[['stop',20,80]]);
  const exposed=run(strategy+'plot(strategy.position_size)',bars,{},60);
  assert.deepEqual(exposed.strategy.trades.map(t=>[t.why,t.qty,t.exit]),[['margin',20,55]]);
});

const chart=Array.from({length:6},(_,i)=>candle(i*300,100+i));
const lower={'self:60':[0,2,4,6,7,9,16,18,19,20,22,24,25,26,29].map(i=>candle(i*60,10+i))};
test('historical lower-timeframe first and last samples handle missing opening minutes and whole gaps',()=>{
  const r=run('indicator("Sparse intrabars")\n'+[
    'plot(request.security("", "1",close,lookahead=barmerge.lookahead_on))',
    'plot(request.security("", "1",close,lookahead=barmerge.lookahead_on,gaps=barmerge.gaps_on))',
    'plot(request.security("", "1",close))',
    '[x,y]=request.security_lower_tf("", "1",[time,close])',
    'plot(array.size(y)>0?array.first(y):na)',
    'plot(array.size(x))'
  ].join('\n'),chart,lower,300);
  assert.deepEqual(r.plots[0].v,[10,16,16,26,30,35]);
  assert.deepEqual(r.plots[1].v,[10,16,null,26,30,35]);
  assert.deepEqual(r.plots[2].v,[14,19,19,29,34,39]);
  assert.deepEqual(r.plots[3].v,r.plots[1].v);
  assert.deepEqual(r.plots[4].v,[3,3,0,3,3,3]);
});

test('security_lower_tf rejects a higher interval unless explicitly ignored and accepts equal intervals',()=>{
  const study=args=>run('indicator("LTF")\na=request.security_lower_tf("",'+args+')\nplot(na(a)?-1:array.size(a))',chart,{},300).plots[0].v;
  assert.throws(()=>study('"15",close'),e=>e.line===3&&/lower.*equal/i.test(e.message));
  assert.deepEqual(study('"15",close,ignore_invalid_timeframe=true'),chart.map(()=>-1));
  assert.deepEqual(study('"5",close'),chart.map(()=>1));
});

test('market entries with resting brackets survive overnight gaps through the stop or target',()=>{
  for(const side of ['long','short'])for(const px of [90,110]){
    const bars=[candle(0,100),...Array.from({length:5},(_,i)=>candle(60+i*60,px))];
    const isLong=side==='long',why=(px>100)===isLong?'target':'stop';
    const r=run('strategy("Gap",commission_type=strategy.commission.cash_per_order,commission_value=1)\nif bar_index==0\n    strategy.entry("E",strategy.'+side+',qty=2)\n    strategy.exit("X","E",stop='+(isLong?95:105)+',limit='+(isLong?105:95)+')',bars,{},60);
    assert.equal(r.strategy.skipped,0);
    assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.why,t.pnl]),[[1,1,px,px,why,-2]]);
  }
});

test('post-fill recalculation can read the same intrabars again',()=>{
  const r=run([
    'strategy("Repeated reads",calc_on_order_fills=true)',
    'a=request.security_lower_tf("","1",close)',
    'if bar_index==0',
    '    strategy.entry("L",strategy.long)',
    'plot(array.size(a))',
    'plot(strategy.position_size)'
  ].join('\n'),chart,lower,300);
  assert.deepEqual(r.plots[0].v,[3,3,0,3,3,3]);
  assert.equal(r.plots[1].v[1],1);
});

test('New York weekly requests confirm on Friday without leaking Friday into Thursday',()=>{
  for(const [month,hour] of [[9,22],[10,23]]){
    const start=Date.UTC(2026,month,month===9?25:1,hour)/1000;
    const end=start+5*86400-3600;
    const daily=[0,1,2,3,4,7].map((d,i)=>candle(start+d*86400+(month===9&&d===7?3600:0),100+i));
    const code='indicator("Friday")\nplot(request.security("","W",close,gaps=barmerge.gaps_on))\nplot(time_close("W"))\nplot(request.security("","W",time_close))';
    for(const rows of [{},{'self:604800':[candle(start,104),candle(daily[5].time,105)]}]){
      const r=run(code,daily,rows,86400);
      assert.deepEqual(r.plots[0].v,[null,null,null,null,104,null]);
      assert.equal(r.plots[1].v[3],end*1000);
      assert.equal(r.plots[2].v[4],end*1000);
    }
    const intraday=[-14400,-10800,-7200,-3600,(month===9?50:49)*3600].map((d,i)=>candle(end+d,101+i));
    const r=run(code,intraday,{'self:604800':[candle(start,104)]},3600);
    assert.deepEqual(r.plots[0].v,[null,null,null,104,null]);
  }
});

test('explicit weekly feed closing time overrides the normal Friday session',()=>{
  const start=utc(20,23),end=utc(24,22);
  const daily=[0,1,2,3,7].map(d=>candle(start+d*86400,100));
  const r=run('indicator("Holiday")\nplot(request.security("","W",close,gaps=barmerge.gaps_on))',
    daily,{'self:604800':[{...candle(start,123),end}]},86400);
  assert.deepEqual(r.plots[0].v,[null,null,null,123,null]);
});

test('decimal tick orders fill on an exact touch but not one tick short',()=>{
  for(const side of ['long','short'])for(const upper of [true,false])for(const touch of [true,false]){
    const open=upper?100.01:100.21;
    const high=upper?(touch?100.21:100.20):open;
    const low=upper?open:(touch?100.01:100.02);
    const target=(side==='long')===upper;
    const bars=Array.from({length:5},(_,i)=>candle(i*60,open,i===1?high:open,i===1?low:open,open));
    const r=run('strategy("Touch")\nif bar_index==0\n    strategy.entry("E",strategy.'+side+',qty=1)\n    strategy.exit("X","E",'+(target?'profit':'loss')+'=20)\nplot(strategy.position_size)',bars,{},60);
    assert.deepEqual(r.strategy.trades.map(t=>[t.j,t.why,t.exit,money(t.pnl)]),
      touch?[[1,target?'target':'stop',upper?high:low,target ? 0.20 : -0.20]]:[]);
  }
});
