'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../assets/cp-core.js'),H=require('../assets/astraea-htf.js'),M=require('../assets/ms-script.js');
const B=Array.from({length:48},(_,i)=>({time:Date.parse('2024-03-11T12:00:00Z')/1000+900*i,open:100+i,high:102+i,low:98+i,close:101+i,volume:25+i}));
const run=(code,opts={})=>C.runChartStrategy(M,H,{lang:'pine',code},B,900,opts);
test('v6 typed bool declarations, assignments, parameters, and UDT fields reject na, unlike v5',()=>{
 for(const src of [
  'bool x = na\nplot(x)','var bool x = true\nx := na\nplot(x)',
  'f(bool x) => x ? 1 : 0\nplot(f(na))','plot(na(close > open) ? 1 : 0)',
  'plot(nz(close > open) ? 1 : 0)','plot(fixnan(close > open) ? 1 : 0)',
  'type Flag\n    bool x = na\nf = Flag.new()\nplot(f.x)',
  'type Flag\n    bool x\nf = Flag.new()\nf.x := na\nplot(f.x)'
 ]){
  assert.throws(()=>run('//@version=6\nindicator("Strict")\n'+src),/bool.*Pine v6|Pine v6.*bool/);
  assert.doesNotThrow(()=>run('//@version=5\nindicator("Legacy")\n'+src));
 }
 const fields='\nindicator("Default")\ntype Flag\n    bool x\nf = Flag.new()\nplot(f.x)';
 assert.equal(run('//@version=6'+fields).plots[0].v[0],0);
 assert.equal(run('//@version=5'+fields).plots[0].v[0],null);
 const conditional='\nindicator("Conditional")\nbool x = if bar_index > 0\n    true\nplot(x)';
 assert.deepEqual(run('//@version=6'+conditional).plots[0].v.slice(0,2),[0,1]);
 assert.deepEqual(run('//@version=5'+conditional).plots[0].v.slice(0,2),[null,1]);
});
test('input descriptors, selected timeframe and cached requests use the same selected data',()=>{
 const src=`//@version=6
indicator("Inputs")
mode = input.string("Close", "Mode", options=["Close","High"])
base = input.source(close, "Price")
session = input.session("0900-1000", "Window")
tf = input.timeframe("60", "Higher TF", options=["60","120"])
a = request.security(syminfo.tickerid, tf, high)
b = request.security(syminfo.tickerid, tf, high)
plot(mode == "High" ? high : base, "Selected source")
plot(not na(time("15", session, "UTC")) ? 1 : 0, "Window")
plot(a-b, "Same request")
plot(timeframe.in_seconds(tf), "Selected timeframe")
plot(a, "Higher high", color=color.new(#787b86,35))`;
 const settings={'Mode':'High','Price':'low','Window':'1200-1300','Higher TF':'120'};
 const r=run(src,{inputs:settings});
 assert.deepEqual(r.inputs.map(q=>[q.k,q.kind]),[['Mode','string'],['Price','source'],['Window','session'],['Higher TF','timeframe']]);
 assert.equal(r.plots[0].v[0],102);assert.equal(run(src,{inputs:{Price:'low'}}).plots[0].v[0],98);
 assert.deepEqual(r.plots[1].v.slice(0,5),[1,1,1,1,0]);
 assert.equal(r.plots[3].v[0],7200);
 assert.equal(r.plots[4].v[6],null);assert.equal(r.plots[4].v[7],109);
 assert.equal(r.plots[4].color.replace(/ /g,''),'rgba(120,123,134,0.65)');
 assert.equal(Object.keys(H.prepare(src,B,M,900,undefined,{tf:'120'}).externalSeries).length,1);
 assert.equal(C.cleanInd([{t:'custom',sid:'script1234',in:settings}])[0].in['Window'],'1200-1300');
});
test('named and positional capital, default size and pyramiding stay consistent',()=>{
 const rest='\nif bar_index < 3\n    strategy.entry("Long", strategy.long)\nif bar_index == 4\n    strategy.close("Long")\nplot(strategy.position_size)';
 const a=run('//@version=6\nstrategy("Sizing", "Pos", false, format.price, 2, scale.right, 3, false, false, 0, 0, strategy.fixed, 2, 5000)'+rest);
 const b=run('//@version=6\nstrategy("Sizing",initial_capital=5000,pyramiding=3,default_qty_value=2)'+rest);
 assert.equal(a.strategy.initialCapital,5000);
 assert.deepEqual(a.plots[0].v.slice(0,7),[0,2,4,6,6,0,0]);
 assert.deepEqual(a.plots[0].v,b.plots[0].v);
 assert.throws(()=>run('//@version=6\nstrategy("Sizing",initial_capital=-1)'+rest),/capital and default quantity.*line 2/);
});
test('chart strategy records verified costs, cancel, native fills, and open positions without a fake exit',()=>{
 const src=`//@version=6
strategy("Sim", overlay=true, initial_capital=5000, default_qty_value=2, commission_type=strategy.commission.cash_per_order, commission_value=1, slippage=1)
if bar_index == 0
    strategy.entry("Long", strategy.long)
if bar_index == 2
    strategy.close("Long")
if bar_index == 5
    strategy.entry("Cancelled", strategy.long, limit=90)
    strategy.cancel("Cancelled")
if barstate.islastconfirmedhistory[1] or bar_index == 46
    strategy.entry("Short", strategy.short)
plot(strategy.position_size)
plot(strategy.position_avg_price)
plot(strategy.equity)
plot(strategy.netprofit)`;
 assert.throws(()=>run(src),/verified contract point value/);
 assert.throws(()=>run(src,{pointValue:20}),/verified minimum tick size/);
 const r=run(src,{pointValue:20,mintick:0.25});
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.entry,t.exit,t.qty,t.pnl]),[['Long',101.25,102.75,2,58]]);
 assert.deepEqual(r.strategy.terminal.openTrades.map(t=>[t.id,t.entry]),[['Short',146.75]]);
 assert.equal(r.strategy.terminal.positionSize,-2);
 assert.equal(r.strategy.terminal.positionAvgPrice,146.75);
 assert.ok(r.strategy.terminal.maxCloseDrawdown>0);
 const marks=C.pineTradeMarkers(r.strategy,B,0,'#00ff00','#ff0000');
 assert.deepEqual(marks.map(x=>x.text),['Sim buy','Sim exit','Sim sell']);
 assert.deepEqual(marks.map(x=>x.time),[B[1].time,B[3].time,B[47].time]);
});
test('unverified contract value leaves monetary outputs unknown but preserves fills',()=>{
 const r=run('//@version=6\nstrategy("No assumed value")\nif bar_index == 0\n    strategy.entry("L", strategy.long)\nplot(strategy.equity)\nplot(strategy.netprofit)');
 assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[null,null]);
 assert.equal(r.strategy.terminal.equity,null);
 assert.equal(r.strategy.terminal.maxCloseDrawdown,null);
 assert.equal(r.strategy.terminal.openTrades.length,1);
});
test('color.new replaces alpha at 0–100 and unsupported visuals fail at their source line',()=>{
 const code='//@version=6\nindicator("Colors")\nplot(close,color=color.new(#787b8680,35))\nplot(close,color=color.new(color.new(#787b86,75),0))\nplot(close,color=#787b8680)';
 const r=run(code);
 assert.deepEqual(r.plots.map(p=>p.color),['rgba(120,123,134,0.65)','#787b86','#787b8680']);
 assert.throws(()=>run(code+'\nbgcolor(color.red)'),e=>e.line===6&&/bgcolor is not supported/.test(e.message));
});
test('indicator label formatting can use chart decimals without becoming an execution tick',()=>{
 const code=`//@version=6
indicator("Price formatting",overlay=true)
label.new(bar_index,high,str.tostring(100.26,format.mintick))`;
 const without=()=>run(code);
 assert.throws(without,/Verified minimum tick size/);
 const display=run(code,{indicatorDisplayDecimals:1});
 assert.equal(display.drawings.at(-1).text,'100.3');
 assert.equal(display.notes.filter(n=>n.includes('chart display precision')).length,1);
 assert.equal(run(code,{mintick:0.25,indicatorDisplayDecimals:1}).drawings.at(-1).text,'100.25');
 assert.throws(()=>run(code.replace('100.26','math.round_to_mintick(100.26)'),{indicatorDisplayDecimals:1}),/verified minimum tick size/);
 assert.throws(()=>run(code.replace('indicator(', 'strategy('),{indicatorDisplayDecimals:1}),/Verified minimum tick size/);
});
