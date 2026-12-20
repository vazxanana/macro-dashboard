'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),M=require('../assets/ms-script.js');
const past=Array.from({length:5},(_,i)=>({time:60*i,open:100+i,high:100+i,low:100+i,close:100+i,volume:1}));
const B=[...past,{time:300,open:105,high:112,low:105,close:109,volume:4}];
const ticks=[
 {open:105,high:105,low:105,close:105,volume:1,confirmed:false},
 {open:105,high:112,low:105,close:112,volume:2,confirmed:false},
 {open:105,high:112,low:105,close:110,volume:3,confirmed:false},
 {open:105,high:112,low:105,close:109,volume:4,confirmed:true}
];
const opts={scriptFirst:true,executionModel:'tradingview-ohlc',baseSec:60,mintick:1,pointValue:1};
const source=`//@version=6
strategy("Explicit market-order tick replay",calc_on_every_tick=true,margin_long=0)
varip int updates=0
var int perbar=0
if barstate.isnew
    updates:=0
updates+=1
perbar+=1
if barstate.isrealtime and updates==1
    strategy.entry("A",strategy.long)
if barstate.isrealtime and updates==3
    strategy.close("A")
plot(updates)
plot(strategy.position_size)
plot(perbar)`;
const run=(s,updates=ticks)=>M.run('pine',s,B,{...opts,realtimeStrategy:true,realtimeTicks:updates});
test('market orders wait for the next supplied price; var rolls back and varip persists',()=>{
 const r=run(source);
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[[1,0,6],[2,1,6],[3,1,6],[4,0,6]]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit]),[[5,5,112,109]]);
 assert.equal(r.strategy.terminal.positionSize,0);
 const historical=M.run('pine',source,B,opts);
 assert.equal(historical.strategy.trades.length,0);
 assert.deepEqual(historical.plots[0].v,[1,1,1,1,1,1]);
});
test('an open position is retained on an unconfirmed final observation',()=>{
 const open=run(source.replace('    strategy.close("A")','    updates:=updates'),ticks.map(t=>({...t,confirmed:false})));
 assert.equal(open.strategy.trades.length,0);
 assert.deepEqual(open.strategy.terminal.openTrades.map(t=>[t.entry,t.qty]),[[112,1]]);
});
test('unobserved extrema and unsupported price orders, close behavior, and fills fail explicitly',()=>{
 assert.throws(()=>run(source,ticks.map((t,i)=>i===1?{...t,close:111}:t)),/every new high\/low/);
 assert.throws(()=>run(source.replace('calc_on_every_tick=true','calc_on_every_tick=false')),/requires calc_on_every_tick=true/);
 assert.throws(()=>run(source.replace('margin_long=0','margin_long=0,process_orders_on_close=true')),/do not yet support fill recalculation, close processing/);
 assert.throws(()=>run(source.replace('margin_long=0','margin_long=0,calc_on_order_fills=true')),/do not yet support fill recalculation/);
 assert.throws(()=>run(source.replace('strategy.entry("A",strategy.long)','strategy.entry("A",strategy.long,limit=110)')),e=>e.line===10&&/market entries and market closes only/.test(e.message));
 assert.throws(()=>M.run('pine',source,B,{...opts,realtimeStrategy:true}),/requires supplied ordered price updates/);
});

test('sampled quote paper warms indicators without creating historical positions and rejects volume',()=>{
 const paper=code=>M.run('pine',code,B,{...opts,realtimeStrategy:true,sampledQuotePaper:true,realtimeTicks:ticks});
 const seeded=source.replace('if barstate.isrealtime and updates==1',
    'if bar_index==1\n    strategy.entry("Historical",strategy.long)\nif barstate.isrealtime and updates==1');
 const legacy=run(seeded).strategy;
 assert.ok([...legacy.terminal.openTrades,...legacy.trades].some(t=>t.id==='Historical'),'legacy explicit replay still executes history');
 const r=paper(seeded);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.entry,t.exit]),[['A',5,5,112,109]]);
 assert.deepEqual(r.realtimeTrace.map(t=>t.values),[[1,0,6],[2,1,6],[3,1,6],[4,0,6]]);
 for(const extra of ['plot(volume)','plot(ta.vwma(close,3))','plot(ta.obv)'])
   assert.throws(()=>paper(source+'\n'+extra),e=>e.line===source.split('\n').length+1&&/quotes have no volume/.test(e.message));
 assert.throws(()=>M.run('pine',source,B,{...opts,sampledQuotePaper:true}),/requires explicit strategy replay/);
});
