'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:8},(_,i)=>({time:i*60,open:100+i,high:101+i,low:99+i,close:100+i,volume:2}));
const run=(body,version=6,opts={})=>MS.run('pine','//@version='+version+'\nindicator("Conditions")\n'+body,bars,opts);
const modes=[{}, {openScripts:true}, {openScripts:true,plainWalk:true}];
// https://www.tradingview.com/pine-script-docs/errors/CE10101/
for(const [kind,body] of [
 ['if','n=ta.change(close)\nif n\n    x=1\nplot(close)'],
 ['else if','if false\n    x=1\nelse if 2\n    x=2\nplot(close)'],
 ['while','while 0\n    break\nplot(close)'],
 ['switch','x=switch\n    2 => 10\n    => 20\nplot(x)'],
 ['ternary','plot(bar_index ? 1 : 0)'],
 ['and','plot(false and 2 ? 1 : 0)'],
 ['or','plot(true or 0 ? 1 : 0)'],
 ['not','plot(not 1 ? 1 : 0)'],
 ['inactive','if false\n    if na\n        x=1\nplot(close)'],
 ['computed','n=close-open\nplot(n ? 1 : 0)']
])test('v6 requires a bool for '+kind,()=>{
 for(const mode of modes)assert.throws(()=>run(body,6,mode),/bool.*line \d+/);
});
test('v5 numeric truth and explicit v6 casting agree across evaluation modes',()=>{
 for(const mode of modes){
  const values=(body,v)=>run(body,v,mode).plots[0].v;
  assert.deepEqual(values('plot(bar_index-1 ? 1 : 0)',5),[1,0,1,1,1,1,1,1]);
  assert.deepEqual(values('plot(bool(bar_index-1) ? 1 : 0)',6),values('plot(bar_index-1 ? 1 : 0)',5));
  assert.deepEqual(values('x=switch bar_index\n    0 => 4\n    => 7\nplot(x)',6),[4,7,7,7,7,7,7,7]);
 }
});
test('conditions use the library version independently from their caller',()=>{
 for(const v of [5,6]){
  const librarySources={'fixture/Check/1':'//@version='+v+'\nlibrary("Check")\nexport pick(int x) => x ? 7 : 3'};
  const call=()=>run('import fixture/Check/1 as check\nplot(check.pick(bar_index))',11-v,{librarySources});
  if(v===6)assert.throws(call,/bool/);
  else assert.deepEqual(call().plots[0].v,[3,7,7,7,7,7,7,7]);
 }
});
test('v6 rejects numeric pivot gates even when no pivot exists on the chart',()=>{
 for(const mode of modes)for(const side of ['high','low']){
  const pivot='ta.pivot'+side+'(5,5)';
  assert.throws(()=>run('if '+pivot+'\n    x=1\nplot(close)',6,mode),/bool condition.*line 3/);
  assert.deepEqual(run('plot(not na('+pivot+') ? 1 : 0)',6,mode).plots[0].v,Array(8).fill(0));
 }
});
