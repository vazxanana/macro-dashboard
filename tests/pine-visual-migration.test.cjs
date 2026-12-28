'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100,volume:2}));
const run=(body,v=6,openScripts=false)=>MS.run('pine','//@version='+v+'\nindicator("Visuals")\n'+body,bars,{baseSec:60,openScripts});
for(const f of ['plot','plotarrow','plotchar','plotshape','fill','bgcolor']){
 test('v6 explains the replacement for transp on '+f,()=>{
  assert.throws(()=>run('if false\n    '+f+'(x, transp=35)\nplot(close)'),/transp.*color\.new.*line 4/);
 });
}
for(const call of ['plot(close,linewidth=0)','plot(close,"P",color.red,-1)','hline(100,linewidth=-3)','hline(100,"H",color.red,hline.style_solid,0)']){
 test('v6 checks inactive literal widths on '+call,()=>{
  assert.throws(()=>run('if false\n    '+call+'\nplot(close)'),/linewidth.*line 4/);
 });
}
for(const f of ['plot','hline'])test(f+' validates computed linewidth in strict and editor modes',()=>{
 for(const mode of [false,true]){
  const body='width=input.int(0,"Width")\n'+f+'(100,linewidth=width)';
  assert.throws(()=>run(body,6,mode),/linewidth.*line 4/);
  const old=run(body,5,mode);
  if(mode)assert.equal((old.plots[0]||old.hlines[0]).w,1);
 }
});
test('v6 accepts the width boundary and a transparent color, and v5 accepts transp',()=>{
 assert.equal(run('plot(close,color=color.new(color.red,35),linewidth=1)').plots[0].w,1);
 assert.equal(run('plot(close,transp=35)',5).plots[0].v[0],100);
});
