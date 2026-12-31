'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:101+i,low:99+i,close:100+i,volume:2}));
const run=(body,v,opts)=>MS.run('pine','//@version='+v+'\nindicator("Conditional returns")\n'+body,bars,opts).plots[0].v;
const modes=[{}, {openScripts:true}, {openScripts:true,plainWalk:true}];
// https://www.tradingview.com/pine-script-docs/language/conditional-structures/
for(const [kind,body] of [
 ['if','x = if bar_index == 1\n    close > 0'],
 ['else if','x = if bar_index == 1\n    true\nelse if bar_index == 4\n    false'],
 ['switch','x = switch bar_index\n    1 => true'],
 ['switch without selector','x = switch\n    bar_index == 1 => close > open - 1'],
 ['switch block','x = switch bar_index\n    1 =>\n        n=close\n        n>0'],
 ['function if','gate() =>\n    if bar_index == 1\n        true\nx=gate()'],
 ['function switch','gate() =>\n    switch bar_index\n        1 => true\nx=gate()'],
 ['nested','x = if bar_index < 3\n    if bar_index == 1\n        true'],
 ['reassignment','bool x=true\nx := if bar_index == 1\n    true']
])test('unmatched Boolean '+kind+' yields false in v6',()=>{
 for(const mode of modes)assert.deepEqual(run(body+'\nplot(x == false ? 0 : 1)',6,mode),[0,1,0,0,0,0]);
});
test('v5 retains missing Boolean values, v6 retains missing numeric values',()=>{
 for(const mode of modes){
  for(const body of ['x=if bar_index==1\n    true','x=switch bar_index\n    1 => true']){
   assert.deepEqual(run(body+'\nplot(na(x) ? 0:1)',5,mode),[0,1,0,0,0,0]);
   assert.deepEqual(run(body.replace('true','10')+'\nplot(na(x) ? 0:1)',6,mode),[0,1,0,0,0,0]);
  }
 }
});
test('explicit defaults still win in both versions',()=>{
 for(const mode of modes)for(const v of [5,6]){
  assert.deepEqual(run('x=switch bar_index\n    1 => false\n    => true\nplot(x ? 1:0)',v,mode),[1,0,1,1,1,1]);
 }
});
test('the defining library controls missing Boolean returns',()=>{
 for(const mode of modes)for(const v of [5,6]){
  const librarySources={'fixture/State/1':'//@version='+v+'\nlibrary("State")\nexport gate(int n) =>\n    if n==1\n        true'};
  const body='import fixture/State/1 as state\nplot(state.gate(bar_index)==false ? 0:1)';
  assert.deepEqual(run(body,11-v,{...mode,librarySources}),v===6?[0,1,0,0,0,0]:[1,1,1,1,1,1]);
 }
});
test('unmatched Boolean switch gates a next-open entry and matched exit',()=>{
 for(const mode of modes)for(const v of [5,6]){
  const src='//@version='+v+'\nstrategy("Gate")\nblocked = switch bar_index\n    2 => true\nif blocked == false and bar_index == 0\n    strategy.entry("E",strategy.long,qty=2)\nif blocked\n    strategy.close("E")';
  const trades=MS.run('pine',src,bars,{...mode,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1}).strategy.trades;
  assert.deepEqual(trades.map(t=>[t.i,t.j,t.entry,t.exit,t.qty,t.fees,t.pnl]),v===6?[[1,3,101,103,2,0,4]]:[]);
 }
});
for(const [kind,body] of [
 ['typed parameter','pick(series bool flag) =>\n    if bar_index==1\n        flag\nx=pick(true)'],
 ['parameter history','pick(bool flag) =>\n    switch bar_index\n        1 => flag[1]\nx=pick(true)'],
 ['typed local','pick() =>\n    bool active=true\n    if bar_index==1\n        active\nx=pick()'],
 ['branch local','x=if bar_index==1\n    bool active=true\n    active'],
 ['global alias','active=close>0\ncopy=active\nx=switch bar_index\n    1 => copy'],
 ['inner shadow','active=100\nx=if bar_index==1\n    bool active=true\n    active'],
 ['chained result','first=if bar_index==1\n    true\nx=if bar_index==1\n    first'],
 ['branch siblings','active=true\nif bar_index==4\n    int active=1\nx=if bar_index==1\n    active']
])test('Boolean return resolving '+kind,()=>{
 for(const mode of modes)assert.deepEqual(run(body+'\nplot(x==false ? 0:1)',6,mode),[0,1,0,0,0,0]);
});
for(const [kind,body] of [
 ['numeric parameter','active=true\npick(int active) =>\n    if bar_index==1\n        active\nx=pick(3)'],
 ['numeric local','active=true\nx=if bar_index==1\n    int active=3\n    active'],
 ['numeric switch arm','active=true\nx=switch bar_index\n    1 =>\n        active=3\n        active']
])test('numeric shadowing keeps missing results for '+kind,()=>{
 for(const mode of modes)assert.deepEqual(run(body+'\nplot(nz(x,9))',6,mode),[9,3,9,9,9,9]);
});
test('numeric loop counters shadow a Boolean global only inside the loop',()=>{
 const body='i=true\nint n=0\nfor i=1 to 2\n    x=if bar_index==1\n        i\n    n+=nz(x,9)\ny=if bar_index==1\n    i\nplot(n+(y==false ? 100:0))';
 for(const opts of modes)assert.deepEqual(run(body,6,opts),[118,3,118,118,118,118]);
});
test('a v5 function keeps its missing typed parameter result across versions',()=>{
 for(const mode of modes){
  const librarySources={'fixture/State/1':'//@version=5\nlibrary("State")\nexport gate(bool b) =>\n    if bar_index==1\n        b'};
  assert.deepEqual(run('import fixture/State/1 as state\nplot(state.gate(true)==false ? 0:1)',6,{...mode,librarySources}),[1,1,1,1,1,1]);
 }
});
