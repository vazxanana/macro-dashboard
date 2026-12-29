'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const bars=Array.from({length:10},(_,i)=>({time:i*60,open:100+i,high:101+i,low:99+i,close:100+i}));
function source(v,call){
 return ['//@version='+v,'strategy("Enum filters")','enum Direction','    both = "Both sides"','    buy = "Long only"','    sell = "Short only"','    flat','enum Other','    buy = "Long only"',
 'side=input.enum('+call+')','if bar_index==2 and side!=Direction.flat','    strategy.entry("E",side==Direction.sell?strategy.short:strategy.long,qty=2)',
 'if bar_index==5','    strategy.close_all()','plot(side==Direction.sell?-1:side==Direction.flat?0:1)'].join('\n');
}
function run(v,open,call,Side){
 const src=source(v,call),opts={baseSec:60,market:'btcusd',inputs:{Side},scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1};
 return open?H.runScript(src,bars,MS,60,{},opts):MS.run('pine',src,bars,opts);
}
for(const v of [5,6])for(const open of [false,true]){
 test('enum choices preserve title order and select actual members v'+v+' editor='+open,()=>{
  const all=run(v,open,'Direction.buy,"Side"','flat');
  assert.deepEqual(all.inputs[0].options,['Both sides','Long only','Short only','flat']);
  assert.deepEqual(all.strategy.trades,[]);
  for(const call of ['Direction.buy,"Side",options=[Direction.sell,Direction.buy]','Direction.buy,"Side",[Direction.sell,Direction.buy]']){
   const r=run(v,open,call,'Short only');
   assert.deepEqual(r.inputs[0].options,['Short only','Long only']);
   assert.equal(r.inputs[0].def,'Long only');
   assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.pnl]),[[3,6,2,-6]]);
   assert.deepEqual(run(v,open,call,'flat').strategy.trades.map(t=>t.pnl),[6]);
   assert.deepEqual(H.scriptInputs(source(v,call),MS)[0].options,['Short only','Long only']);
  }
 });
 test('enum dropdown validates membership v'+v+' editor='+open,()=>{
  for(const options of ['[Direction.sell]','[Direction.buy,Other.buy]','[Direction.buy,"Long only"]','[Direction.buy,1]'])
   assert.throws(()=>run(v,open,'Direction.buy,"Side",options='+options),/input.enum.*line 10/);
  assert.throws(()=>run(v,open,'"Long only","Side"'),/input.enum.*line 10/);
 });
}
