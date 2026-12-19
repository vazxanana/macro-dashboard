'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[1,2,3,4,5].map((p,i)=>({time:1704067200+i*60,open:p,high:p,low:p,close:p}));
const pine=(version,body,options={},candles=bars)=>MS.run('pine','//@version='+version+'\nindicator("Comparison fixture")\n'+body,candles,{baseSec:60,...options});
const plots=r=>r.plots.map(x=>x.v);
const comparisons=['==','!=','<','<=','>','>='];
test('Pine v6 returns false for every comparison with an undefined series operand',()=>{
 const script=['x=close[1]','y=open[1]',...comparisons.map(op=>'plot(x '+op+' y ? 1:0)'),
  'plot(x != close ? 1:0)','plot(open != x ? 1:0)','plot(na(x) ? 1:0)','plot(not (x == y) ? 1:0)'].join('\n');
 assert.deepEqual(plots(pine(6,script)),[
  [0,1,1,1,1],[0,0,0,0,0],[0,0,0,0,0],[0,1,1,1,1],[0,0,0,0,0],[0,1,1,1,1],
  [0,1,1,1,1],[0,1,1,1,1],[1,0,0,0,0],[1,0,0,0,0],
 ]);
});
test('Pine v6 diagnoses a bare na operand even when the branch never executes',()=>{
 for(const op of comparisons)
  for(const expr of ['na '+op+' close','close '+op+' (na)'])
   assert.throws(()=>pine(6,'if false\n    a = '+expr+'\nplot(close)'),/cannot compare directly with na.*na\(value\)/i);
 assert.deepEqual(plots(pine(6,'x=close[1]\nplot(x != float(na) ? 1:0)'))[0],[0,0,0,0,0]);
});
test('comparison rules follow the owning pinned library and run during constant initialization',()=>{
 const lib=(v)=>'//@version='+v+'\nlibrary("Comparisons")\nexport same(float x, float y) => x == y';
 const libraries={'fixture/Compare/5':lib(5),'fixture/Compare/6':lib(6)+'\nconst float MAYBE = na\nexport const bool FLAG = MAYBE != 1.0'};
 const body='import fixture/Compare/5 as old\nimport fixture/Compare/6 as newlib\nx=close[1]\ny=open[1]\nplot(old.same(x,y)?1:0)\nplot(newlib.same(x,y)?1:0)\nplot(newlib.FLAG?1:0)\nplot(x==y?1:0)';
 assert.deepEqual(plots(pine(6,body,{librarySources:libraries})),[[1,1,1,1,1],[0,1,1,1,1],[0,0,0,0,0],[0,1,1,1,1]]);
 assert.deepEqual(plots(pine(5,body,{librarySources:libraries})),[[1,1,1,1,1],[0,1,1,1,1],[0,0,0,0,0],[1,1,1,1,1]]);
 const invalid=lib(6)+'\nexport const bool FLAG = na != 1.0';
 assert.throws(()=>pine(5,body,{librarySources:{...libraries,'fixture/Compare/6':invalid}}),/cannot compare directly with na/i);
});
test('a provisional candle cannot trigger an inequality when the computed operand is undefined',()=>{
 const candles=bars.slice(0,4).concat({time:bars[4].time,open:5,high:8,low:4,close:4});
 const ticks=[{open:5,high:8,low:5,close:8,confirmed:false},{open:5,high:8,low:4,close:4,confirmed:true}];
 const body='x=close>6?close:na\nplot(x != open?1:0)\nplot(na(x)?1:0)';
 assert.deepEqual(pine(6,body,{realtimeTicks:ticks},candles).realtimeTrace.map(t=>t.values),[[1,0],[0,1]]);
});
