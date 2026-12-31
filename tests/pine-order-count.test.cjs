'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
const bars=Array.from({length:8},(_,i)=>({time:1704067200+i*60,open:100,high:101,low:99,close:100,volume:1}));
function run(limit,orders,settings='',input=bars){
  const src=['//@version=6','strategy("Order limit",pyramiding=3'+settings+')',
    'strategy.risk.max_intraday_filled_orders(count='+limit+')',
    ...orders.flatMap((cmd,i)=>cmd?['if bar_index=='+i,...cmd.split('\n').map(s=>'    '+s)]:[]),
    'plot(strategy.position_size)'].join('\n');
  return H.runScript(src,input,P,60,{},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,quantityStep:1,preserveOpenPositions:true});
}
const a='strategy.entry("A",strategy.long,qty=2)',b='strategy.entry("B",strategy.long,qty=2)';
const ranges=bars.map((b,i)=>i===1?{...b,high:110,low:90}:b);
for(const side of ['long','short'])for(const recalc of [false,true]){
 test('fill ceiling cancels later '+side+' triggers on the same candle, recalc='+recalc,()=>{
  const d=side==='long'?1:-1;
  const orders=[2,4,6].map(n=>'strategy.entry("L'+n+'",strategy.'+side+',qty=1,limit='+(100-d*n)+')').join('\n');
  const r=run(2,[orders],',calc_on_order_fills='+recalc,ranges);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.entry,t.qty]),[['L2',100-d*2,1],['L4',100-d*4,1]]);
 });
}
test('a partial exit consumes the last allowance and cancels the later target',()=>{
 const r=run(2,[a+'\nstrategy.exit("First","A",qty=1,limit=102)\nstrategy.exit("Later","A",limit=105)'],'',ranges);
 assert.deepEqual(r.strategy.trades.map(t=>[t.qty,t.exitComment==='Risk limit'?'risk':t.exitId]),[[1,'First'],[1,'risk']]);
});
test('a new session restarts the fill allowance without inheriting a halt',()=>{
 const input=bars.map((b,i)=>({...b,time:b.time+(i>=3?86400:0)}));
 const r=run(2,[a,'strategy.close_all()',b,b,'strategy.close_all()'],'',input);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j]),[['A',1,2],['B',4,5]]);
});
test('close processing cancels extra orders even before the next trading day',()=>{
 const input=bars.map((b,i)=>({...b,time:b.time+(i>=1?86400:0)}));
 const r=run(1,[a+'\n'+b],',process_orders_on_close=true',input);
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty]),[['A',2]]);
 assert.equal(r.plots[0].v.at(-1),0);
});
test('fill limits do not depend on cash conversion metadata',()=>{
 for(const version of [5,6]){
  const src='//@version='+version+'\nstrategy("No cash",pyramiding=3)\nstrategy.risk.max_intraday_filled_orders(1)\nif bar_index==0\n    '+a+'\nif bar_index==2\n    '+b+'\nplot(strategy.position_size)';
  const r=P.run('pine',src,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,preserveOpenPositions:true});
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.exitComment]),[['A',2,'Risk limit']]);
  assert.equal(r.plots[0].v.at(-1),0);
 }
});
test('a reversal closing multiple entries counts as a single filled order',()=>{
  for(const flip of ['strategy.entry("R",strategy.short,qty=1)','strategy.order("R",strategy.short,qty=5)']){
    const r=run(4,[a,b,flip]);
    assert.deepEqual(r.plots[0].v,[0,2,4,-1,-1,-1,-1,-1]);
    assert.equal(r.strategy.trades.length,2);
    const capped=run(3,[a,b,flip]);
    assert.deepEqual(capped.plots[0].v,[0,2,4,-1,0,0,0,0]);
  }
});
test('one close_all across pyramided trades leaves room for a fourth entry',()=>{
  const r=run(4,[a,b,'strategy.close_all()',a]);
  assert.deepEqual(r.plots[0].v,[0,2,4,0,2,0,0,0]);
});
test('a FIFO bracket touching two lots consumes one fill allowance',()=>{
  const r=run(4,[a.replace('qty=2','qty=1'),b,'strategy.exit("X","B",limit=101)']);
  assert.deepEqual(r.plots[0].v,[0,1,3,1,1,1,1,1]);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty]),[['A',1],['B',1]]);
});
test('a rejected order consumes no daily allowance',()=>{
  const r=run(2,['strategy.entry("tiny",strategy.long,qty=5000)',a],',margin_long=100,initial_capital=5000');
  assert.equal(r.plots[0].v.at(-1),2);
});
test('process-on-close fills stay in their original trading day',()=>{
  const input=bars.map((b,i)=>({...b,time:b.time+(i>=1?86400:0)}));
  const r=run(2,[a,b],',process_orders_on_close=true',input);
  assert.equal(r.plots[0].v.at(-1),4);
});
test('a single implicit or oversized FIFO bracket cannot repeatedly consume the newer lot',()=>{
  for(const qty of ['',',qty=20',',qty_percent=100']){
    const r=run(10,[a.replace('qty=2','qty=1'),b,'strategy.exit("X","B",limit=101'+qty+')'],',commission_type=strategy.commission.cash_per_order,commission_value=2');
    assert.equal(r.plots[0].v.at(-1),1);
    assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.fees,t.pnl]),[['A',1,3,-2],['B',1,2,-1]]);
  }
});
