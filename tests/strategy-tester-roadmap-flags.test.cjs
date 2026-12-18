'use strict';
// T30: deterministic execution/guard matrix for this simulator, not native TradingView traces.
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=Array.from({length:8},(_,i)=>({time:i*60,open:100+i,high:104+i,low:98+i,close:102+i,volume:2}));
const lower=bars.flatMap(b=>[{...b,high:b.open,low:b.open,close:b.open,volume:1},{...b,time:b.time+30,volume:1}]);
const ticks=[{open:107,high:107,low:107,close:107,volume:1,confirmed:false},
 {open:107,high:111,low:105,close:109,volume:2,confirmed:true}];
const opt={baseSec:60,mintick:1,pointValue:1,executionModel:'tradingview-ohlc',scriptFirst:true};
const flags=['calc_on_every_tick','calc_on_order_fills','process_orders_on_close','use_bar_magnifier'];
function source(v) {
 return '//@version=6\nstrategy("T30",'+v.map((on,i)=>flags[i]+'='+on).join(',')+
  ')\nif bar_index == 1\n    strategy.entry("E",strategy.long)\nif bar_index == 4\n    strategy.close("E")\nplot(strategy.position_size)';
}
for(let mask=0;mask<16;mask++){
 const bits=flags.map((_,i)=>Boolean(mask&(1<<i)));
 const [tick,fill,close,mag]=bits;
 const title=bits.map(x=>+x).join('');
 test('T30 historical flags '+title,()=>{
  const run=()=>MS.run('pine',source(bits),bars,{...opt,...(mag?{magnifierSec:30,magnifierBars:lower}:{})});
  if(fill&&close){assert.throws(run,/process_orders_on_close with calc_on_order_fills is unsupported/);return;}
  if(tick){assert.throws(run,/does not yet support strategy setting calc_on_every_tick/);return;}
  const result=run();
  assert.equal(result.strategy.trades.length,1);
  const t=result.strategy.trades[0];
  assert.deepEqual([t.i,t.j,t.entry,t.exit,t.why],close?[1,4,103,106,'script']:[2,5,102,105,'script']);
  assert.equal(result.notes.some(n=>n.includes('Historical lower-candle broker replay')),mag);
  assert.equal(result.notes.some(n=>n.includes('Historical fill recalculation')),fill);
 });
 test('T30 explicit realtime strategy replay fails closed '+title,()=>{
  assert.throws(()=>MS.run('pine',source(bits),bars,{...opt,realtimeTicks:ticks}),/Realtime indicator replay does not yet support strategies/);
  if(mag)assert.throws(()=>MS.run('pine',source(bits),bars,{...opt,realtimeTicks:ticks,magnifierSec:30,magnifierBars:lower}),/Realtime indicator replay does not support external data, libraries, or broker settings/);
 });
}
test('T30 replay fixture validation: identical updates are accepted for an indicator',()=>{
 const r=MS.run('pine','//@version=6\nindicator("Replay control")\nplot(close)',bars,{baseSec:60,realtimeTicks:ticks});
 assert.deepEqual(r.realtimeTrace.map(t=>[t.confirmed,t.values[0]]),[[false,107],[true,109]]);
});
