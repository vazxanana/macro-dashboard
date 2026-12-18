'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const ST=require('../assets/cp-strategy.js');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:106,low:90,close:100+i}));
function replay(body,options={},settings='',data=bars,enabled=true){
  const source='//@version=6\nstrategy("Fill",calc_on_order_fills='+enabled+settings+')\n'+body;
  return MS.run('pine',source,data,{baseSec:60,mintick:1,pointValue:1,executionModel:'tradingview-ohlc',scriptFirst:true,...options});
}
const enter='if bar_index == 0\n    strategy.entry("E",strategy.long)';
const bracket=enter+'\nif strategy.position_size > 0\n    strategy.exit("X","E",stop=strategy.position_avg_price-5,limit=strategy.position_avg_price+5)';
const count='\nvarip int calls = -1\ncalls += 1\nplot(calls)';
const flip='if strategy.position_size <= 0\n    strategy.entry("L",strategy.long)\nelse\n    strategy.entry("S",strategy.short)';
test('recalculation brackets the slipped entry immediately and records actual risk',()=>{
  const result=replay(bracket,{},',slippage=1');
  const t=result.strategy.trades[0];
  assert.deepEqual([t.entry,t.stop,t.target,t.exit,t.i,t.j,t.why],[101,96,106,106,1,1,'target']);
  assert.equal(ST.fromScript(bars,{rule:'signals'},result).trades[0].R,1);
  assert.match(result.notes.join(' '),/lookahead/);
  assert.equal(replay(bracket,{},'',bars,false).strategy.trades[0].j,2);
});
test('short bracket sees the remaining leg, never a pre-entry high',()=>{
  const src=enter.replace('long)','short,stop=98)')+'\nif strategy.position_size < 0\n    strategy.exit("X","E",stop=strategy.position_avg_price+4,limit=strategy.position_avg_price-6)';
  const t=replay(src).strategy.trades[0];
  assert.deepEqual([t.entry,t.stop,t.exit,t.j,t.why],[98,102,92,1,'target']);
});
test('market reversals wait until the next point and a close fill runs once',()=>{
  const r=replay(flip+count);
  assert.deepEqual(r.plots[0].v,[0,4,8,12,16,20]);
  assert.deepEqual(r.strategy.trades.slice(0,5).map(t=>t.entry),[100,106,90,101,100]);
});
test('market close generated mid-leg fills at the next point',()=>{
  const t=replay(enter.replace('long)','long,stop=102)')+'\nif strategy.position_size > 0\n    strategy.close("E")').strategy.trades[0];
  assert.deepEqual([t.entry,t.exit,t.why],[102,106,'script']);
});
test('varip persists across fills while var, moving windows and history commit once',()=>{
  const src=bracket+count+'\nvar int b = -1\nb += 1\nplot(b)\nplot(ta.sma(close,2))\nplot(ta.cum(close))\nplot(strategy.position_size[1])';
  const p=replay(src).plots;
  assert.deepEqual(p.map(x=>x.v),[[0,3,4,5,6,7],[0,1,2,3,4,5],[null,100.5,101.5,102.5,103.5,104.5],[100,201,303,406,510,615],[null,0,0,0,0,0]]);
});
test('simultaneous entries are visible together, no extra pass on rejected pyramiding',()=>{
  const src=enter+'\n    strategy.entry("B",strategy.long)'+count+'\nplot(strategy.position_size)';
  const r=replay(src,{},',pyramiding=2');
  assert.deepEqual([r.plots[0].v[1],r.plots[1].v[1]],[2,2]);
  assert.deepEqual(replay('strategy.entry("A",strategy.long)'+count).plots[0].v,[0,2,3,4,5,6]);
});
test('partial protection and stops set on a later bar do not create initial risk',()=>{
  assert.equal(replay(bracket.replace('stop=', 'qty_percent=50,stop=')).strategy.trades[0].risk,null);
  assert.equal(replay(bracket.replace('if strategy.position_size','if bar_index >= 2 and strategy.position_size')).strategy.trades[0].risk,null);
});
test('a fill can cancel an untouched sibling before the next price move',()=>{
  const r=replay(enter+'\n    strategy.entry("B",strategy.short,stop=94)\nif strategy.position_size > 0\n    strategy.cancel("B")');
  assert.deepEqual(r.strategy.trades.map(t=>t.id),['E']);
});
test('historical alerts distinguish every execution, once per bar and close',()=>{
  const r=replay(bracket+'\nalert("each",alert.freq_all)\nalert("one")\nalert("close",alert.freq_once_per_bar_close)');
  assert.deepEqual(r.historicalAlerts.filter(a=>a.bar===1).map(a=>a.message),['each','one','each','each','close']);
});
test('lower candles provide separate tick opportunities without duplicating history',()=>{
  const rows=bars.flatMap(b=>[{...b,high:102,low:99,close:100},{...b,time:b.time+30}]);
  const r=replay(flip+count,{magnifierSec:30,magnifierBars:rows});
  assert.deepEqual(r.plots[0].v,[0,8,16,24,32,40]);
  assert.equal(r.strategy.trades[4].t0,90);
});
test('unimplemented execution settings and reference rollback fail explicitly',()=>{
  for(const options of [{executionModel:'conservative'},{scriptFirst:false}])assert.throws(()=>replay(enter,options),/TradingView-style/);
  for(const setting of ['process_orders_on_close=true','margin_long=50','calc_on_every_tick=true','calc_on_every_history_tick=true'])assert.throws(()=>replay(enter,{},','+setting),/unsupported|does not yet support/);
  assert.throws(()=>replay(enter+'\nstrategy.close_all(immediately=true)'),/Immediate closes/);
  assert.throws(()=>replay(enter+'\nvar a=array.new_float(0)\na.push(1)'),/roll back/);
});

test('a marketable limit submitted after a fill waits for another price point',()=>{
  const r=replay(enter+'\nif strategy.position_size == 1\n    strategy.entry("B",strategy.long,limit=110)',{},',pyramiding=2');
  assert.deepEqual(r.strategy.trades.map(t=>t.entry),[100,106]);
});
test('a stop-limit activation alone does not recalculate',()=>{
  const r=replay(enter.replace('long)','long,stop=105,limit=80)')+count);
  assert.deepEqual(r.plots[0].v,[0,1,2,3,4,5]);
});
