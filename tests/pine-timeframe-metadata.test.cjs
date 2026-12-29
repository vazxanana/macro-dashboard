'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const fields=['isticks','isseconds','isminutes','isintraday','isdaily','isweekly','ismonthly','isdwm'];
const bars=sec=>Array.from({length:8},(_,i)=>({time:i*sec,open:100,high:100,low:100,close:100}));
const run=(body,sec=60,v=6,h='indicator("Timeframe metadata")',opts={})=>MS.run('pine','//@version='+v+'\n'+h+'\n'+body,bars(sec),{baseSec:sec,...opts});
const first=r=>r.plots.map(p=>p.v[0]);
test('fixed chart timeframes expose the correct multiplier, unit flags and versioned period',()=>{
 for(const [v,sec,period,m,yes] of [
  [6,30,'30S',30,['isseconds','isintraday']],
  [6,14400,'240',240,['isminutes','isintraday']],
  [6,86400,'1D',1,['isdaily','isdwm']],
  [5,86400,'D',1,['isdaily','isdwm']],
  [6,172800,'2D',2,['isdaily','isdwm']],
  [6,604800,'1W',1,['isweekly','isdwm']],
  [5,604800,'W',1,['isweekly','isdwm']],
 ]){
  const script=['plot(timeframe.period == "'+period+'"?1:0)','plot(timeframe.multiplier)',...fields.map(f=>'plot(timeframe.'+f+'?1:0)')].join('\n');
  assert.deepEqual(first(run(script,sec,v)),[1,m,...fields.map(f=>+yes.includes(f))],period);
 }
});
test('timeframe.in_seconds converts documented fixed units and defaults to the chart timeframe',()=>{
 const inputs=['','""','timeframe="30S"','"60"','"D"','"2D"','"1W"'];
 assert.deepEqual(first(run(inputs.map(x=>'plot(timeframe.in_seconds('+x+'))').join('\n'),900)),[900,900,30,3600,86400,172800,604800]);
 for(const x of ['"1H"','"7S"','"3651D"','"13M"','"10T"'])
  assert.throws(()=>run('plot(timeframe.in_seconds('+x+'))'),/Unsupported timeframe/);
});
test('a timeframe check selects only the intended strategy schedule',()=>{
 const code='if timeframe.isminutes and timeframe.in_seconds() == timeframe.in_seconds("15") and bar_index == 1\n    strategy.entry("L",strategy.long)\nif bar_index==4\n    strategy.close("L")';
 const opts={scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1};
 assert.deepEqual(run(code,900,6,'strategy("Schedule")',opts).strategy.trades.map(t=>[t.i,t.j]),[[2,5]]);
 assert.deepEqual(run(code,3600,6,'strategy("Schedule")',opts).strategy.trades,[]);
});

test('from_seconds rounds to valid second intervals and uses minutes above 45 seconds',()=>{
 const sec=[-2,0,1,2,5,6,10,11,15,16,30,31,45,46,59,60,61];
 const expected=['1S','1S','1S','5S','5S','10S','10S','15S','15S','30S','30S','45S','45S','1','1','1','2'];
 const source=sec.map((n,i)=>'plot(timeframe.from_seconds(seconds='+n+')=="'+expected[i]+'"?1:0)').join('\n');
 assert.deepEqual(first(run(source)),sec.map(()=>1));
});
test('from_seconds preserves exact day counts and prefers weeks only for exact multiples',()=>{
 const days=[1,6,7,8,14,30,31,42,90,364,365,366,500];
 const expected=['1D','6D','1W','8D','2W','30D','31D','6W','90D','52W','365D','12M','12M'];
 const source=days.map((d,i)=>'plot(timeframe.from_seconds('+d+'*86400)=="'+expected[i]+'"?1:0)').join('\n');
 assert.deepEqual(first(run(source)),days.map(()=>1));
 assert.equal(first(run('plot(timeframe.from_seconds(604799)=="7D"?1:0)'))[0],1);
});
test('month conversions round trip without accumulating 30-day drift',()=>{
 const months=Array.from({length:12},(_,i)=>(i+1)+'M');
 const source=months.map(m=>'plot(timeframe.from_seconds(timeframe.in_seconds("'+m+'"))=="'+m+'"?1:0)').join('\n');
 for(const openScripts of [false,true])assert.deepEqual(first(run(source,60,6,undefined,{openScripts})),months.map(()=>1));
});
test('a rounded request interval drives orders on the correct one-second candles',()=>{
 const H=require('../assets/astraea-htf');
 const data=Array.from({length:20},(_,i)=>({time:i,open:100+i,high:101+i,low:99+i,close:100+i}));
 const code=[
   '//@version=6','strategy("Seconds")','tf=timeframe.from_seconds(3)',
   'c=request.security("",tf,close,gaps=barmerge.gaps_on)',
   'if not na(c) and c<108','    strategy.entry("L",strategy.long)',
   'if not na(c) and c>=108','    strategy.close("L")','plot(c)'
 ].join('\n');
 const r=H.runScript(code,data,MS,1,{},{market:'btcusd',scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,preserveOpenPositions:true});
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.pnl]),[[5,10,105,110,5]]);
});

test('monthly expressions convert their own period without changing the daily main chart',()=>{
 const H=require('../assets/astraea-htf');
 const data=Array.from({length:92},(_,i)=>({time:Date.UTC(2026,0,i+1)/1000,open:100,high:101,low:99,close:100}));
 const src='//@version=6\nindicator("Month length")\n[a,b]=request.security("","M",[timeframe.in_seconds(),timeframe.in_seconds(timeframe.main_period)])\nplot(a)\nplot(b)';
 const r=H.runScript(src,data,MS,86400,{},{market:'btcusd'});
 assert.deepEqual(r.plots.map(p=>p.v[30]),[2628003,86400]);
});

test('generated intervals cover the input with the shortest valid duration',()=>{
 let seed=301;
 const valid=[1,5,10,15,30,45];
 for(const [count,unit] of [[1440,60],[365,86400],[52,604800],[12,2628003]]){
   for(let i=1;i<=count;i++)valid.push(i*unit);
 }
 valid.sort((a,b)=>a-b);
 const data=Array.from({length:600},(_,i)=>{
   seed=seed*16807%2147483647;
   const price=1+seed%[60,86400,31536000][i%3];
   return {time:i*60,open:price,high:price,low:price,close:price};
 });
 const src='//@version=6\nindicator("Convert")\nplot(timeframe.in_seconds(timeframe.from_seconds(int(close))))';
 const actual=MS.run('pine',src,data,{baseSec:60}).plots[0].v;
 assert.deepEqual(actual,data.map(b=>valid.find(x=>x>=b.close)));
});
// https://www.tradingview.com/pine-script-docs/concepts/timeframes/
test('editor and request contexts reject invalid multipliers at the source line',()=>{
 const H=require('../assets/astraea-htf');
 for(const bad of ['0','0D','7S','60S','1441','366D','53W','13M']){
  for(const expr of ['timeframe.in_seconds(TF)','timeframe.change(TF) ? 1 : 0','request.security("",TF,close)','array.size(request.security_lower_tf("",TF,close,ignore_invalid_timeframe=true))']){
   const code='//@version=6\nindicator("Invalid")\nplot('+expr.replace('TF',JSON.stringify(bad))+')';
   assert.throws(()=>H.runScript(code,bars(60),MS,60,{},{market:'btcusd'}),e=>
     /Unsupported timeframe/.test(e.message)&&e.message.includes(bad)&&/line 3/.test(e.message),expr+' '+bad);
  }
 }
});
test('editor and strict timeframe conversion accept the same unit bounds',()=>{
 const H=require('../assets/astraea-htf');
 const frames=['','S','5S','10S','15S','30S','45S','1','1440','D','365D','W','52W','M','12M'];
 const body=frames.map(tf=>'plot(timeframe.in_seconds("'+tf+'"))').join('\n');
 const editor=H.runScript('//@version=6\nindicator("Bounds")\n'+body,bars(60),MS,60,{},{market:'btcusd'});
 assert.deepEqual(first(editor),first(run(body)));
});
