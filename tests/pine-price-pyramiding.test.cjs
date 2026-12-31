'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
// https://www.tradingview.com/pine-script-docs/concepts/strategies/#pyramiding
function replay(commands,{settings='',bars={},pyramiding=1,version=6,openScripts=false}={}){
 const candles=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100,...bars[i]}));
 const src='//@version='+version+'\nstrategy("Batch",pyramiding='+pyramiding+settings+')\n'+commands+'\nif bar_index==4\n    strategy.close_all()\nplot(strategy.position_size)';
 return MS.run('pine',src,candles,{baseSec:60,mintick:1,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,openScripts});
}
const compact=r=>r.strategy.trades.map(t=>[t.id,t.i,t.entry,t.qty,t.j,t.exit,t.pnl]);
const block=(i,...orders)=>'if bar_index=='+i+'\n    '+orders.join('\n    ');
const order=(id,d,extra='')=>'strategy.entry("'+id+'",strategy.'+(d===1?'long':'short')+',qty=1'+(extra?','+extra:'')+')';
const both={high:110,low:90};
for(const d of [1,-1])for(const kind of ['limit','stop','stop-limit']){
 const sign=kind==='limit'?-d:d;
 const ticket=(id,n)=>order(id,d,kind==='stop-limit'?'stop='+(100+sign*n)+',limit='+(100+sign*(n+1)):kind+'='+(100+sign*n));
 const near=ticket('Near',3),far=ticket('Far',6);
 test('same-tick '+kind+' orders can exceed pyramiding in direction '+d,()=>{
  for(const version of [5,6])for(const openScripts of [false,true]){
   const r=replay(block(0,far,near),{bars:{1:both},version,openScripts});
   assert.deepEqual(compact(r),[['Near',1,100+sign*3,1,5,100,-d*sign*3],['Far',1,100+sign*6,1,5,100,-d*sign*6]]);
   assert.equal(r.plots[0].v[1],2*d);
  }
 });
 test('separately submitted '+kind+' orders retain the normal cap in direction '+d,()=>{
  const r=replay(block(0,far)+'\n'+block(1,near),{bars:{2:both}});
  assert.deepEqual(compact(r),[['Near',2,100+sign*3,1,5,100,-d*sign*3]]);
 });
}
test('market entries are still capped',()=>{
 assert.deepEqual(compact(replay(block(0,order('A',1),order('B',1)))),[['A',1,100,1,5,100,0]]);
});
test('a later fill of the same price batch retains its placement identity',()=>{
 const r=replay(block(0,order('A',1,'limit=98'),order('B',1,'limit=94')),{bars:{1:{low:97},2:{low:92}}});
 assert.deepEqual(compact(r),[['A',1,98,1,5,100,2],['B',2,94,1,5,100,6]]);
});
test('a market fill in the same pass does not unlock a price order',()=>{
 const r=replay(block(0,order('A',1),order('B',1,'limit=96')),{bars:{1:both}});
 assert.deepEqual(compact(r),[['A',1,100,1,5,100,0]]);
});
test('fill recalculations on the same candle are separate submissions',()=>{
 const src=block(0,order('A',1,'limit=98'))+'\nif strategy.position_size==1 and bar_index==1\n    '+order('B',1,'limit=96');
 const r=replay(src,{bars:{1:both},settings:',calc_on_order_fills=true'});
 assert.deepEqual(compact(r),[['A',1,98,1,5,100,2]]);
});
test('two price orders from separate fill passes on bar one do not share a slot',()=>{
 const src=block(0,order('A',1))+'\nif bar_index==1 and strategy.position_size==1\n    '+order('B',1,'limit=98')+
  '\nif bar_index==1 and strategy.position_size==2\n    '+order('C',1,'limit=96');
 const r=replay(src,{bars:{1:both},settings:',calc_on_order_fills=true',pyramiding:2});
 assert.deepEqual(compact(r),[['A',1,100,1,5,100,0],['B',1,98,1,5,100,2]]);
});
test('a same-pass price pair can use the last available slot but not bypass a full position',()=>{
 const src=block(0,order('A',1))+'\n'+block(1,order('B',1,'limit=98'),order('C',1,'limit=96'));
 const expected=[['A',1,100,1,5,100,0]];
 assert.deepEqual(compact(replay(src,{bars:{2:both}})),expected);
 assert.deepEqual(compact(replay(src,{bars:{2:both},pyramiding:2})),expected.concat([['B',2,98,1,5,100,2],['C',2,96,1,5,100,4]]));
});
test('OCA cancellation and position caps still apply to same-pass price orders',()=>{
 const group=',oca_name="L",oca_type=strategy.oca.cancel';
 const src=suffix=>block(0,order('A',1,'limit=98'+suffix),order('B',1,'limit=96'+suffix));
 for(const code of [src(group),'strategy.risk.max_position_size(1)\n'+src('')]){
  assert.deepEqual(compact(replay(code,{bars:{1:both}})),[['A',1,98,1,5,100,2]]);
 }
});
for(const version of [5,6])for(const d of [1,-1]){
 const suffix=' v'+version+' dir='+d;
 const side=d===1?'long':'short',opp=d===1?'short':'long';
 const bars=Array.from({length:143},(_,i)=>{
  const px=100+d*(i===139?5:i===140?2:i%4);
  return {time:i*60,open:px,high:px+1,low:px-1,close:px,volume:1};
 });
 const run=(kind,openScripts=false,executionModel='tradingview-ohlc')=>{
  const src=['//@version='+version,'strategy("Stack",initial_capital=100000,pyramiding=1,commission_type=strategy.commission.cash_per_contract,commission_value=0.5)',
   'if bar_index<137','    strategy.'+kind+'("A",strategy.'+side+',qty=1)',
   'if bar_index==138','    strategy.order("reverse",strategy.'+opp+',qty=140)',
   'if bar_index==139','    strategy.close_all()',
   'plot(strategy.opentrades)','plot(strategy.position_size)','plot(strategy.netprofit)'].join('\n');
  return MS.run('pine',src,bars,{baseSec:60,scriptFirst:true,executionModel,pointValue:1,mintick:1,quantityStep:1,openScripts});
 };
 test('strategy.order builds beyond 100 lots and nets every ticket before reversing'+suffix,()=>{
  for(const editor of [false,true]){
   const r=run('order',editor);
   assert.equal(r.plots[0].v[137],137);
   assert.equal(r.plots[1].v[139],-3*d);
   const expected=Array.from({length:137},(_,i)=>['A',i+1,bars[i+1].open,1,139,bars[139].open,4-(i+1)%4]);
   expected.push(['reverse',139,bars[139].open,3,140,bars[140].open,6]);
   assert.deepEqual(compact(r),expected);
   assert.equal(r.plots[2].v.at(-1),expected.reduce((n,t)=>n+t[6],0));
  }
 });
 test('strategy.entry still enforces the declared one-entry limit'+suffix,()=>{
  const r=run('entry');
  assert.equal(r.plots[0].v[137],1);
  assert.equal(r.plots[1].v[139],-139*d);
 });
 test('default fill model also retains all order tickets'+suffix,()=>{
  const r=run('order',false,null);
  assert.equal(r.plots[0].v[137],137);
  assert.equal(r.plots[1].v[139],-3*d);
 });
}
