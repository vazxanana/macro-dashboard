'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
for(const v of [5,6])for(const openScripts of [false,true])for(const d of [1,-1]){
 const suffix=' v'+v+' editor='+openScripts+' direction='+d;
 const px=n=>100+d*n;
 const bars=[[0,0,0,0],[0,6,0,5],[5,5,1,2],[2,4,0,3],[3,14,2,8],[8,8,8,8]].map(([o,h,l,c],i)=>({
  time:i*60,open:px(o),high:Math.max(px(h),px(l)),low:Math.min(px(h),px(l)),close:px(c),volume:1
 }));
 const run=body=>{
  const src='//@version='+v+'\nstrategy("Amend",commission_type=strategy.commission.cash_per_contract,commission_value=0.5)\nif bar_index==0\n    strategy.entry("A",strategy.'+(d>0?'long':'short')+',qty=4)\n    strategy.exit("trim","A",qty=1,profit=4)\n'+body+'\nplot(strategy.position_size)';
  const r=P.run('pine',src,bars,{openScripts,baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,mintick:1,quantityStep:1,preserveOpenPositions:true});
  return r.strategy.trades.map(t=>[t.exitId,t.j,t.qty,t.exit,t.pnl]);
 };
 const expected=[['trim',1,1,px(4),3],['runner',4,3,px(12),33]];
 const trail='    strategy.exit("runner","A",trail_points=5,trail_offset=2)';
 test('inactive dynamic trailing level preserves target'+suffix,()=>{
  for(const level of ['trail_price','trail_points']){
   const body='    strategy.exit("runner","A",profit=12,'+level+'=bar_index>0?20:na,trail_offset=2)';
   assert.deepEqual(run(body),expected);
  }
 });
 test('a fixed amendment clears the prior trailing peak before reactivation'+suffix,()=>{
  const body=trail+'\nif bar_index==1\n    strategy.exit("runner","A",profit=20)\nif bar_index==2\n    strategy.exit("runner","A",trail_points=10,trail_offset=2)';
  assert.deepEqual(run(body),expected);
 });
 test('a repeated live trail retains its peak'+suffix,()=>{
  assert.deepEqual(run(trail+'\nif bar_index==1\n'+trail),[expected[0],['runner',2,3,px(4),9]]);
 });
 test('an incomplete dynamic trail reserves no quantity'+suffix,()=>{
  for(const args of ['trail_points=na,trail_offset=2','trail_price=105,trail_offset=na']){
   assert.deepEqual(run('    strategy.exit("idle","A",'+args+')\n    strategy.exit("runner","A",profit=12)'),expected);
  }
  assert.throws(()=>run('    strategy.exit("bad","A",trail_points=5,trail_offset=-1)'),/positive offset.*line 6/i);
 });
}
