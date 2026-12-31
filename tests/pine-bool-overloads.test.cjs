'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:101+i,low:99+i,close:100+i,volume:2}));
const run=(body,v,opts)=>MS.run('pine','//@version='+v+'\nindicator("Boolean overloads")\n'+body,bars,opts);
const modes=[{}, {openScripts:true}, {openScripts:true,plainWalk:true}];
// https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#boolean-values-cannot-be-na
for(const expr of ['na(true)','nz(source=close>open)','fixnan(source=not false)','na(x=barstate.isfirst)','nz(close,replacement=false)','fixnan(bool(close))','na(na(close))','nz((close>open)[1])','na(true and false)']){
 test('v6 rejects inactive Boolean overload '+expr,()=>{
  for(const opts of modes)assert.throws(()=>run('if false\n    x='+expr+'\nplot(close)',6,opts),/does not accept bool.*line 4/);
 });
}
test('v6 validates computed nz replacement even if source is present',()=>{
 for(const opts of modes)for(const source of ['close','close[1]']){
  assert.throws(()=>run('flag=close>open\nplot(nz('+source+',flag))',6,opts),/does not accept bool.*line 4/);
 }
});
test('v5 retains Boolean overloads and missing history',()=>{
 for(const opts of modes){
  const r=run('flag=bar_index==0\nplot(na(flag[1]) ? 1:0)\nplot(nz(flag[1],true) ? 1:0)\nplot(fixnan(flag) ? 1:0)',5,opts);
  assert.deepEqual(r.plots.map(p=>p.v.slice(0,3)),[[1,0,0],[1,1,0],[1,0,0]]);
 }
});
test('v6 numeric and named overloads remain valid',()=>{
 for(const opts of modes){
  const r=run('plot(na(x=close[1]) ? 1:0)\nplot(nz(source=close[1],replacement=9))\nplot(fixnan(source=close))',6,opts);
  assert.deepEqual(r.plots.map(p=>p.v.slice(0,2)),[[1,0],[9,100],[100,101]]);
 }
});
test('v6 evaluates a rolling replacement once per call, including bars with a source',()=>{
 for(const opts of modes){
  const r=run('plot(nz(bar_index % 2 == 0 ? close : na,ta.cum(1)))',6,opts);
  assert.deepEqual(r.plots[0].v,[100,2,102,4,104,6]);
 }
});
for(const [kind,body,line] of [
 ['global alias','flag=close>open\nalias=flag\nif false\n    x=na(alias)',6],
 ['typed local history','if false\n    bool flag=true\n    x=fixnan(source=flag[1])',5],
 ['replacement','flag=true\nplot(true ? close : nz(close,replacement=flag))',4],
 ['parameter','unused(bool flag) => na(flag)',3],
 ['function body','unused(bool flag) =>\n    if false\n        nz(flag)',5],
 ['switch arm','flag=close>0\nx=switch bar_index\n    -1 => nz(flag)\n    => 0',5],
 ['else if','flag=true\nif true\n    x=1\nelse if na(flag)\n    x=2',6],
 ['conditional result','flag=if bar_index==0\n    true\nif false\n    x=nz(flag)',6],
 ['loop bound','flag=true\nif false\n    for i=0 to nz(flag)\n        x=i',5],
 ['nested expression','flag=true\nif false\n    x=math.max(1,nz(flag))',5]
])test('v6 resolves inactive Boolean argument through '+kind,()=>{
 for(const mode of modes)assert.throws(()=>run(body+'\nplot(close)',6,mode),e=>e.message.includes('does not accept bool')&&e.message.includes('line '+line));
});
for(const [kind,body] of [
 ['function parameter','flag=true\nf(float flag) => nz(flag)\nplot(f(5))'],
 ['loop counter','flag=true\nint x=0\nfor flag=2 to 3\n    x+=nz(flag)\nplot(x)'],
 ['branch variable','flag=true\nx=if true\n    float flag=5\n    nz(flag)\nplot(x)'],
 ['sibling','flag=5\nif false\n    bool flag=true\nplot(nz(flag))']
])test('numeric shadowing still permits nz for '+kind,()=>{
 for(const mode of modes)assert.deepEqual(run(body,6,mode).plots[0].v,Array(6).fill(5));
});
test('v5 still accepts a Boolean argument in a skipped function',()=>{
 for(const mode of modes)assert.equal(run('unused(bool flag) => na(flag)\nplot(close)',5,mode).plots[0].v[0],100);
});
