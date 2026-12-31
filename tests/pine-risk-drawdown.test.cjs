'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
// https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.risk.max_drawdown
const percent='strategy.percent_of_equity',cash='strategy.cash';
function replay(args,{v=6,side=1,openScripts=false,extra='',low=90,peak=100,path,late=false}={}){
 const bars=(path||[100,100,peak,[100,100,low,100],100,100,100,100]).map((p,i)=>{
  const [o,h,l,c]=Array.isArray(p)?p:[p,p,p,p];
  return {time:1704067200+i*60+(i>=5?86400:0),open:side>0?o:200-o,high:side>0?h:200-l,low:side>0?l:200-h,close:side>0?c:200-c,volume:2};
 });
 const src=['//@version='+v,'strategy("Total risk",initial_capital=100,margin_long=0,margin_short=0,pyramiding=3)',
  'strategy.risk.max_drawdown('+args+')',extra,
  'if bar_index==0','    strategy.entry("First",strategy.'+(side>0?'long':'short')+',qty=1)',
  late?'if bar_index==2\n    strategy.entry("Late",strategy.long,limit=85)':'',
  'if bar_index==5','    strategy.entry("Retry",strategy.'+(side>0?'long':'short')+',qty=1)','plot(strategy.position_size)'].join('\n');
 return MS.run('pine',src,bars,{baseSec:60,mintick:1,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,preserveOpenPositions:true,openScripts});
}
for(const [args,msg] of [['10',/strategy.cash/],['10,"bad"',/strategy.cash/],['101,'+percent,/100/],['-1,'+percent,/100/]]){
 test('max_drawdown rejects '+args+' at the call',()=>{
  for(const v of [5,6])assert.throws(()=>replay(args,{v}),e=>msg.test(e.message)&&e.message.includes('line 3'));
 });
}
test('percentage boundaries and large cash limits are valid',()=>{
 for(const args of ['0,'+percent,'100,'+percent,'value=120,type='+cash])assert.doesNotThrow(()=>replay(args));
});
for(const side of [1,-1])for(const kind of [percent,cash]){
 test('total loss persists after a recovered candle and session change, '+side+' '+kind,()=>{
  for(const v of [5,6])for(const openScripts of [false,true]){
   const r=replay('10,'+kind,{side,v,openScripts});
   assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.exitComment]),[['First','Risk limit']]);
   assert.equal(r.plots[0].v.at(-1),0);
   assert.equal(replay('11,'+kind,{side,v,openScripts}).strategy.trades.length,0);
  }
 });
}
test('an intraday halt alone permits retry, a simultaneous total halt does not',()=>{
 for(const kind of [cash,percent]){
  const extra='strategy.risk.max_intraday_loss(10,'+kind+')';
  assert.equal(replay('20,'+percent,{extra}).plots[0].v.at(-1),1);
  assert.equal(replay('10,'+percent,{extra}).plots[0].v.at(-1),0);
 }
});
test('loss limit cancels a later pending entry',()=>{
 const r=replay('10,'+cash,{low:80,late:true});
 assert.deepEqual(r.strategy.trades.map(t=>t.id),['First']);
});
test('percentage calculation uses the high reached before a retracement',()=>{
 const run=low=>replay('10,'+percent,{path:[100,100,[100,120,100,120],[120,120,low,120],120,120,120]});
 assert.equal(run(109).strategy.trades.length,0);
 assert.equal(run(108).strategy.trades[0]?.exitComment,'Risk limit');
});
test('the stricter drawdown unit can change as peak equity rises',()=>{
 for(const [first,second] of [['10,'+percent,'15,'+cash],['15,'+cash,'10,'+percent]]){
  const extra='strategy.risk.max_drawdown('+second+')';
  const run=(peak,drop)=>replay(first,{extra,path:[100,100,peak,peak-drop,peak-drop,peak-drop,peak-drop]});
  assert.equal(run(100,10).strategy.trades[0]?.exitComment,'Risk limit');
  assert.equal(run(200,14).strategy.trades.length,0);
  assert.equal(run(200,15).strategy.trades[0]?.exitComment,'Risk limit');
 }
});
test('lower candles determine whether the loss occurred before or after entry',()=>{
 const parents=Array.from({length:6},(_,i)=>({time:i*120,open:100,high:i===1?110:100,low:i===1?90:100,close:100}));
 const source='//@version=6\nstrategy("Magnified drawdown",use_bar_magnifier=true,initial_capital=100,margin_long=0)\nstrategy.risk.max_drawdown(15,strategy.cash)\nif bar_index==0\n    strategy.entry("Break",strategy.long,stop=105)';
 function run(highFirst){
  const children=Array.from({length:12},(_,i)=>({time:i*60,open:100,high:100,low:100,close:100}));
  children[highFirst?2:3].high=110;
  children[highFirst?3:2].low=90;
  return MS.run('pine',source,parents,{baseSec:120,magnifierSec:60,magnifierBars:children,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:1,pointValue:1,preserveOpenPositions:true});
 }
 assert.equal(run(false).strategy.trades.length,0);
 const row=run(true).strategy.trades[0];
 assert.deepEqual([row.t0,row.entry,row.exitComment],[120,105,'Risk limit']);
});
