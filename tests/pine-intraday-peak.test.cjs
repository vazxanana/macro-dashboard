'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
// https://www.tradingview.com/pine-script-reference/v6/#fun_strategy.risk.max_intraday_loss
function replay(path,{side=1,limit=10,version=6,reset=Infinity,kind='strategy.percent_of_equity',qty=1,extra='',openScripts=false}={}){
 const bars=path.map((p,i)=>{
  const [open,high,low,close]=Array.isArray(p)?p:[p,p,p,p];
  return {time:1704067200+i*60+(i>=reset?86400:0),open,high,low,close,volume:2};
 });
 const src=['//@version='+version,'strategy("Peak",initial_capital=100,margin_long=0,margin_short=0,pyramiding=3)',
  'strategy.risk.max_intraday_loss('+limit+(kind?','+kind:'')+')',
  'if bar_index==0','    strategy.entry("E",strategy.'+(side===1?'long':'short')+',qty='+qty+')',
  extra,'plot(strategy.position_size)'].join('\n');
 return MS.run('pine',src,bars,{baseSec:60,mintick:1,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,preserveOpenPositions:true,openScripts});
}
for(const side of [1,-1])for(const version of [5,6]){
 test('session equity peak controls a profitable retracement v'+version+' direction '+side,()=>{
  for(const openScripts of [false,true]){
   const run=delta=>replay([100,100,100+20*side,100+delta*side,100+delta*side,100+delta*side],{side,version,openScripts});
   assert.equal(run(9).strategy.trades.length,0);
   assert.deepEqual(run(8).strategy.trades.map(t=>[t.id,t.qty,t.exitComment,t.pnl]),[['E',1,'Risk limit',8]]);
  }
 });
}
test('a later recovery cannot undo an intrabar peak loss',()=>{
 const r=replay([100,100,120,[120,120,107,119],119,119]);
 assert.equal(r.strategy.trades[0]?.exitComment,'Risk limit');
});
test('a new session uses its own opening equity and forgets the old peak',()=>{
 const r=replay([100,100,120,105,100,100],{reset:3});
 assert.equal(r.strategy.trades.length,0);
});
test('a favorable session gap establishes the new maximum before its first close',()=>{
 const r=replay([100,100,100,[120,120,108,108],108,108],{reset:3});
 assert.equal(r.strategy.trades[0]?.exitComment,'Risk limit');
});
test('nonpositive equity under percentage risk prevents next-day reentry',()=>{
 const r=replay([100,100,45,45,45,45,45],{qty:2,reset:4,extra:'if bar_index==4\n    strategy.entry("Retry",strategy.long)'});
 assert.equal(r.plots[0].v.at(-1),0);
});
test('percentage limits above 100 are rejected without restricting cash amounts',()=>{
 const flat=[100,100,100,100,100,100];
 assert.throws(()=>replay(flat,{limit:101}),/100.*line 3/);
 assert.doesNotThrow(()=>replay(flat,{limit:101,kind:'strategy.cash'}));
});
test('a later limit entry cannot fill after a session breach',()=>{
 const extra='if bar_index==2\n    strategy.entry("Late",strategy.long,limit=105)';
 const r=replay([100,100,120,[120,120,104,111],111,111],{extra});
 assert.deepEqual(r.strategy.trades.map(t=>t.id),['E']);
});
test('a session halt resets only if equity stayed positive',()=>{
 const extra='if bar_index==4\n    strategy.entry("Retry",strategy.long)';
 const retry=low=>replay([100,100,[100,100,low,100],100,100,100,100],{qty:2,reset:4,extra});
 assert.equal(retry(90).plots[0].v.at(-1),1);
 assert.equal(retry(50).plots[0].v.at(-1),0);
});
for(const side of [1,-1])test('cash losses are checked during a recovered candle, direction '+side,()=>{
 const price=100-side*10;
 const path=[100,100,[100,Math.max(price,100),Math.min(price,100),100],100,100,100];
 const run=limit=>replay(path,{side,kind:'strategy.cash',limit});
 assert.equal(run(11).strategy.trades.length,0);
 assert.equal(run(10).strategy.trades[0]?.exitComment,'Risk limit');
});
test('a cash halt resets the following session even after negative equity',()=>{
 const r=replay([100,100,[100,100,45,100],100,100,100,100],{qty:2,reset:4,kind:'strategy.cash',extra:'if bar_index==4\n    strategy.entry("Retry",strategy.long)'});
 assert.equal(r.strategy.trades[0]?.exitComment,'Risk limit');
 assert.equal(r.plots[0].v.at(-1),1);
});
test('a session gap resets the historical cash baseline to the opening mark',()=>{
 for(const version of [5,6]){
  const run=low=>replay([100,100,100,[80,80,low,79],79,79],{version,reset:3,kind:'strategy.cash'});
  assert.equal(run(71).strategy.trades.length,0);
  assert.equal(run(70).strategy.trades[0]?.exitComment,'Risk limit');
 }
});
test('percentage boundaries are inclusive and loss type is required',()=>{
 const flat=[100,100,100,100,100,100];
 assert.doesNotThrow(()=>replay(flat,{limit:0}));
 assert.doesNotThrow(()=>replay(flat,{limit:100}));
 assert.throws(()=>replay(flat,{limit:-1}),/line 3/);
 assert.throws(()=>replay(flat,{kind:'"unknown"'}),/strategy.cash.*line 3/);
 assert.throws(()=>replay(flat,{kind:''}),/strategy.cash.*line 3/);
});
for(const kind of ['strategy.cash','strategy.percent_of_equity']){
 test('magnified '+kind+' only uses adverse prices after the stop entry',()=>{
  const chart=Array.from({length:6},(_,i)=>({time:i*180,open:100,high:i===1?110:100,low:i===1?89:100,close:100}));
  function run(highFirst){
   const path=highFirst?[[100,110,100,110],[110,110,89,89],[89,100,89,100]]:
    [[100,100,89,89],[89,110,89,110],[110,110,100,100]];
   const lower=Array.from({length:18},(_,i)=>{
    const [open,high,low,close]=path[i-3]||[100,100,100,100];
    return {time:i*60,open,high,low,close};
   });
   const code='//@version=6\nstrategy("Risk path",initial_capital=100,margin_long=0,use_bar_magnifier=true)\nstrategy.risk.max_intraday_loss(12,'+kind+')\nif bar_index==0\n    strategy.entry("Break",strategy.long,qty=1,stop=105)';
   return MS.run('pine',code,chart,{baseSec:180,magnifierSec:60,magnifierBars:lower,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,mintick:1,preserveOpenPositions:true});
  }
  assert.equal(run(false).strategy.trades.length,0);
  const t=run(true).strategy.trades[0];
  assert.deepEqual([t?.entry,t?.t0,t?.exitComment],[105,180,'Risk limit']);
 });
}
