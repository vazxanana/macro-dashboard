'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js'),C=require('../assets/cp-core.js');
const prices=(rows)=>rows.map(([open,high,low,close,volume=10],i)=>({time:1700006400+i*3600,open,high,low,close,volume}));
const fill=rows=>prices(rows.concat(Array.from({length:Math.max(0,5-rows.length)},()=>[100,100,100,100])));
const invoke=(code,B,extra={})=>C.runChartStrategy(M,H,{lang:'pine',code},B,3600,{pointValue:10,mintick:.25,...extra});
const indicator='//@version=6\nindicator("Parity fixture")\n',strategy='//@version=6\nstrategy("Parity fixture", initial_capital=5000, margin_long=0, margin_short=0)\n';
test('intrabar mark catches loss invisible at the close, and only uses a verified point value',()=>{
 const b=fill([[100,100,100,100],[100,103,96,100],[100,100,100,100]]);
 const code=strategy+'if bar_index == 0\n    strategy.entry("L",strategy.long)\nplot(strategy.max_drawdown)';
 const r=invoke(code,b);
 assert.equal(r.strategy.terminal.maxCloseDrawdown,0);
 assert.equal(r.strategy.terminal.maxIntrabarDrawdown,40);
 assert.equal(r.strategy.terminal.maxIntrabarMarkedDrawdown,70);
 assert.equal(r.plots[0].v[1],40);
 assert.equal(invoke(code,b,{pointValue:undefined}).strategy.terminal.maxIntrabarDrawdown,null);
});
test('path cannot charge a low after a target exit, and a crossed gap stop fills at open',()=>{
 const t=strategy+'if bar_index == 0\n    strategy.entry("L",strategy.long)\n    strategy.exit("X","L",limit=104,stop=90)';
 const a=invoke(t,fill([[100,100,100,100],[103,105,95,100]]));
 assert.equal(a.strategy.trades[0].exit,104);
 assert.equal(a.strategy.terminal.maxIntrabarDrawdown,0);
 const g=strategy+'if bar_index == 0\n    strategy.entry("L",strategy.long)\n    strategy.exit("X","L",stop=98)';
 const b=invoke(g,fill([[100,100,100,100],[100,102,99,100],[95,97,92,96]]));
 assert.equal(b.strategy.trades[0].exit,95);
 assert.equal(b.strategy.terminal.maxIntrabarDrawdown,50);
});
test('simultaneous bracket hits follow open proximity; an exact tie uses the documented local low-first convention',()=>{
 const c=strategy+'if bar_index == 0\n    strategy.entry("L",strategy.long)\n    strategy.exit("X","L",limit=104,stop=96)';
 const run=o=>invoke(c,fill([[100,100,100,100],[100,101,99,100],[o,105,95,100]])).strategy.trades[0];
 assert.deepEqual([run(103).why,run(97).why,run(100).why],['target','stop','stop']);
});
test('zero-volume bars contribute no VWAP weight; entirely unweighted data is explicit',()=>{
 const candles=prices([[20,20,20,20,0],[10,10,10,10,2],[99,99,99,99,0],[14,14,14,14,2],[50,50,50,50,0]]);
 const v=invoke(indicator+'plot(ta.vwap(close))',candles).plots[0].v;
 assert.deepEqual(v,[null,10,10,12,12]);
 assert.throws(()=>invoke(indicator+'plot(ta.vwap(close))',candles.map(b=>({...b,volume:0}))),/Volume data is unavailable/);
});
test('a series-driven comparison request and statically unsupported visuals have source-line errors',()=>{
 const b=fill([[100,100,100,100]]);
 assert.throws(()=>invoke(indicator+'string tf = bar_index % 2 == 0 ? "60" : "240"\nplot(request.security(syminfo.tickerid, tf, close))',b),
   e=>e.line===4&&/request.security timeframe/.test(e.message));
 assert.throws(()=>invoke(indicator+'if false\n    bgcolor(color.red)\nplot(close)',b),e=>e.line===4&&/bgcolor is not supported/.test(e.message));
});
test('nested var state is isolated by invocation and over-limit drawing objects roll out in FIFO order',()=>{
 const code=`//@version=6
indicator("Caps", max_lines_count=2, max_labels_count=3)
count(float v) =>
    var float sum = 0
    if v > 0
        var float nested = 0
        nested := nested + v
        sum := nested
    sum
plot(count(1))
plot(count(2))
line.new(bar_index,1,bar_index+1,1)
label.new(bar_index,close,"Keep")`;
 const r=invoke(code,fill([[100,100,100,100]]));
 assert.deepEqual(r.plots.map(x=>x.v),[[1,2,3,4,5],[2,4,6,8,10]]);
 assert.deepEqual(r.drawings.filter(x=>x.drawing==='line').map(x=>x.x1),[3,4]);
 assert.deepEqual(r.drawings.filter(x=>x.drawing==='label').map(x=>x.x),[2,3,4]);
});
test('close-order callbacks can create the next bracket but cannot consume a prior extreme',()=>{
 const code=`//@version=6
strategy("Closing tick",process_orders_on_close=true,calc_on_order_fills=true,margin_long=0)
var int ordinary = 0
varip int executions = 0
ordinary += 1
executions += 1
if bar_index == 0 and strategy.position_size == 0
    strategy.entry("L",strategy.long)
if strategy.position_size > 0
    strategy.exit("Bracket","L",stop=strategy.position_avg_price-5,limit=strategy.position_avg_price+5)
plot(ordinary)
plot(executions)`;
 const r=invoke(code,fill([[100,120,80,105],[106,116,103,111]]));
 const t=r.strategy.trades[0];
 assert.deepEqual([t.i,t.j,t.entry,t.exit,t.risk],[0,1,105,110,5]);
 assert.deepEqual(r.plots.map(x=>x.v),[[1,2,3,4,5],[1,4,5,6,7]]);
});
test('hidden strategy diagnostic plots remain usable as numbers without becoming chart overlays',()=>{
 const r=invoke(strategy+'plot(strategy.position_size,display=display.none)',fill([[100,100,100,100]]));
 assert.equal(r.plots[0].hidden,true);
 assert.deepEqual(r.plots[0].v,[0,0,0,0,0]);
 assert.throws(()=>invoke(indicator+'plot(close,display=display.data_window)',fill([[100,100,100,100]])), e=>e.line===3&&/display.all or display.none/.test(e.message));
});
