'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[100,101,102,103,104].map((p,i)=>({time:1704067200+i*60,open:p,high:p,low:p,close:p}));
const ops=['==','!=','<','<=','>','>='];
// TradingView v5/v6 Type system: float comparison operands round to nine fractional digits.
for(const v of [5,6]) test('Pine v'+v+' rounds only float comparison operands',()=>{
 const cases=[
   ['0.1+0.2','0.3',[1,0,0,1,0,1]],
   ['1.0000000004','1',[1,0,0,1,0,1]],
   ['-1.0000000006','-1',[0,1,1,1,0,0]],
   ['-1.0000000004','-1',[1,0,0,1,0,1]],
   ['0.0000000004','0.0000000006',[0,1,1,1,0,0]],
   ['0.0000000006','0.0000000014',[1,0,0,1,0,1]],
   ['1704067200','1704067201',[0,1,1,1,0,0]],
 ];
 const run=body=>MS.run('pine','//@version='+v+'\nindicator("Compare")\n'+body,bars).plots.map(p=>p.v[0]);
 for(const [l,r,expected] of cases){
  const body=ops.map(op=>'plot((('+l+') '+op+' ('+r+'))?1:0)').join('\n');
  assert.deepEqual(run(body),expected,l+' vs '+r);
 }
 assert.deepEqual(run('plot(0.0000000004+0.0000000004)'),[0.0000000008]);
});
test('a rounded equality can place a strategy order on the matching signal bar',()=>{
 const source='//@version=6\nstrategy("Compare orders")\nif bar_index == 0 and close + 0.0000000004 == close\n    strategy.entry("L", strategy.long)\nif bar_index == 2\n    strategy.close("L")';
 const r=MS.run('pine',source,bars,{baseSec:60,scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'});
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit]),[[1,3,101,103]]);
});
