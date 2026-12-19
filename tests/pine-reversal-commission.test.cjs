'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:7},(_,i)=>({time:1704067200+i*60,open:100,high:100,low:100,close:100}));
function run(feeType='cash_per_order',first='long'){
 const second=first==='long'?'short':'long';
 const code=`//@version=6
strategy("Reversal fee",initial_capital=100000,pyramiding=2,commission_type=strategy.commission.${feeType},commission_value=2)
if bar_index==0
    strategy.entry("A",strategy.${first},qty=1)
if bar_index==1
    strategy.entry("B",strategy.${first},qty=1)
if bar_index==2
    strategy.entry("R",strategy.${second},qty=2)
plot(strategy.equity)
plot(strategy.position_size)
plot(strategy.opentrades.commission(0))
`;
 return MS.run('pine',code,bars,{baseSec:60,mintick:.01,pointValue:1,scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
}
test('automatic reversal charges one fee across the FIFO closes and the opposite entry',()=>{
 for(const first of ['long','short']){
  const r=run('cash_per_order',first),dir=first==='long'?1:-1;
  assert.deepEqual(r.plots[0].v,[100000,99998,99996,99994,99994,99994,99994]);
  assert.deepEqual(r.plots[1].v,[0,1,2,-2,-2,-2,-2].map(n=>n===0?0:dir*n));
  assert.deepEqual(r.plots[2].v,[0,2,2,1,1,1,1]);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.fees,t.why]),[['A',1,2.5,'reverse'],['B',1,2.5,'reverse']]);
 }
});
test('cash-per-contract commission remains proportional to the complete reversal transaction',()=>{
 const r=run('cash_per_contract');
 assert.deepEqual(r.plots[0].v,[100000,99998,99996,99988,99988,99988,99988]);
 assert.deepEqual(r.strategy.trades.map(t=>t.fees),[4,4]);
 assert.equal(r.plots[2].v[3],4);
});
