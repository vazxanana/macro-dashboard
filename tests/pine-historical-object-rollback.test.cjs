'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:106,low:90,close:100+i}));
const run=body=>MS.run('pine','//@version=6\nstrategy("Object rollback",calc_on_order_fills=true)\n'+body,bars,
 {baseSec:60,mintick:1,pointValue:1,executionModel:'tradingview-ohlc',scriptFirst:true});
const bracket=[
 'if bar_index == 0',
 '    strategy.entry("E",strategy.long)',
 'if strategy.position_size > 0',
 '    strategy.exit("X","E",stop=strategy.position_avg_price-5,limit=strategy.position_avg_price+5)'
];
test('historical fill passes roll back ordinary UDT writes through a local var alias but retain varip fields',()=>{
 const r=run([
  'type Counter',
  '    int closed = 0',
  '    varip int executions = 0',
  'bump(Counter source) =>',
  '    var Counter alias = source',
  '    alias.closed += 1',
  '    alias.closed += 1',
  '    alias.executions += 1',
  '    alias.closed',
  'var Counter original = Counter.new()',
  ...bracket,
  'plot(bump(original))',
  'plot(original.closed)',
  'plot(original.executions)'
 ].join('\n'));
 assert.deepEqual(r.plots.map(p=>p.v),[[2,4,6,8,10,12],[2,4,6,8,10,12],[1,4,5,6,7,8]]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.entry,t.exit]),[['E',1,1,100,105]]);
});
test('historical fill replacement of a nested UDT reference cannot escape to the close',()=>{
 const r=run([
  'type Cell',
  '    int value = 0',
  'type Holder',
  '    Cell item',
  'var Cell initial = Cell.new()',
  'var Holder holder = Holder.new(initial)',
  ...bracket.slice(0,2),
  'if strategy.position_size > 0',
  '    holder.item := Cell.new(104)',
  '    holder.item.value += 1',
  '    strategy.exit("X","E",stop=95,limit=holder.item.value)',
  'else',
  '    holder.item.value += 1',
  'plot(holder.item.value)',
  'plot(initial.value)'
 ].join('\n'));
 assert.deepEqual(r.plots.map(p=>p.v),[[1,2,3,4,5,6],[1,2,3,4,5,6]]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.entry,t.exit]),[['E',1,1,100,105]]);
});
test('local type declarations remain rejected before simulated fills',()=>{
 const script=[
  'if bar_index == 0',
  '    strategy.entry("E",strategy.long)',
  'if strategy.position_size > 0',
  '    type Late',
  '        int value = 0',
  '    late = Late.new()',
  'plot(close)'
 ].join('\n');
 assert.throws(()=>run(script),/Type declarations must be top-level/);
});
