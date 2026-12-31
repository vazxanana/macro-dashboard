'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
// https://www.tradingview.com/pine-script-docs/concepts/strategies/#closing-a-market-position
function replay(version,rule,d,unit){
 const candles=Array.from({length:7},(_,i)=>{
  const open=100+(i>=2?d*2:0);
  return {time:i*60,open,high:open+(i===3?(d>0?7:10):1),low:open-(i===3?(d>0?10:7):1),close:open};
 });
 const side=d>0?'long':'short',q=n=>(unit*n).toFixed(12);
 const src=[
  '//@version='+version,
  'strategy("Reservations",pyramiding=2,slippage=1,close_entries_rule="'+rule+'",commission_type=strategy.commission.cash_per_order,commission_value=1)',
  'if bar_index==0',
  '    strategy.entry("Old",strategy.'+side+',qty='+q(1)+')',
  'if bar_index==1',
  '    strategy.entry("New",strategy.'+side+',qty='+q(3)+')',
  'if bar_index==2',
  '    strategy.exit("Scale","New",qty='+q(2)+',profit=4,limit='+(100+d*8)+')',
  '    strategy.exit("Runner","New",loss=6,stop='+(100-d*5)+')',
  'if bar_index==3',
  '    strategy.close_all()',
  'plot(strategy.position_size)'
 ].join('\n');
 return MS.run('pine',src,candles,{baseSec:60,scriptFirst:true,mintick:.5,pointValue:1/unit,quantityStep:unit,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
}
for(const v of [5,6])for(const rule of ['ANY','FIFO'])for(const d of [1,-1])for(const unit of [1,.1,1e-11]){
 test('paired exits with slippage v'+v+' '+rule+' direction '+d+' unit '+unit,()=>{
  const r=replay(v,rule,d,unit),rows=r.strategy.trades;
  const target=100+d*(v===6?4.5:8),stop=100-d*(v===6?1:5.5);
  const old=100+d*.5,newer=100+d*2.5;
  const expected=rule==='FIFO'?
    [['Old',1,3,old,target,1,1.5],['New',2,3,newer,target,1,1/3+.5],['New',2,3,newer,stop,2,2/3+1]]:
    [['New',2,3,newer,target,2,2/3+1],['New',2,3,newer,stop,1,1/3+1],['Old',1,4,old,100+d*1.5,1,2]];
  assert.deepEqual(rows.map(t=>[t.id,t.i,t.j,t.entry,t.exit,Math.round(t.qty/unit)]),expected.map(t=>t.slice(0,6)));
  rows.forEach((t,i)=>{
   const [,,,entry,exit,qty,fees]=expected[i];
   assert.ok(Math.abs(t.fees-fees)<1e-9);
   assert.ok(Math.abs(t.pnl-(d*(exit-entry)*qty-fees))<1e-8);
  });
  assert.equal(r.plots[0].v[4],0);
 });
}
const small=1e-11;
function positions(code){
 const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:110,low:90,close:100}));
 const src='//@version=6\nstrategy("Small sizes")\n'+code+'\nplot(strategy.position_size)';
 const r=MS.run('pine',src,bars,{baseSec:60,scriptFirst:true,mintick:1,quantityStep:small,pointValue:1,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
 return r.plots[0].v.map(n=>Math.round(n/small));
}
test('netting preserves the final step when an order reverses exposure',()=>{
 const code='if bar_index==0\n    strategy.entry("E",strategy.long,qty=0.00000000002)\nif bar_index==1\n    strategy.order("R",strategy.short,qty=0.00000000003)';
 assert.deepEqual(positions(code),[0,2,-1,-1,-1,-1]);
});
test('OCA reduction preserves the final step of a larger sibling order',()=>{
 const code='if bar_index==0\n    strategy.order("A",strategy.long,qty=0.00000000002,limit=98,oca_name="g",oca_type=strategy.oca.reduce)\n    strategy.order("B",strategy.long,qty=0.00000000003,limit=96,oca_name="g",oca_type=strategy.oca.reduce)';
 assert.deepEqual(positions(code),[0,3,3,3,3,3]);
});
test('a one-step risk cap trims instead of cancelling a larger entry',()=>{
 const code='strategy.risk.max_position_size(0.00000000001)\nif bar_index==0\n    strategy.entry("E",strategy.long,qty=0.00000000002)';
 assert.deepEqual(positions(code),[0,1,1,1,1,1]);
});
