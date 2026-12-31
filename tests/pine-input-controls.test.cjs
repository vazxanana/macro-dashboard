'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const bars=Array.from({length:12},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100}));
function run(v,body,inputs={}){
 return MS.run('pine','//@version='+v+'\nindicator("Fields")\n'+body,bars,{baseSec:60,inputs});
}
for(const v of [5,6]){
 test('positional bounded numeric and dropdown descriptors v'+v,()=>{
  const r=run(v,['n=input.int(3,"Count",1,9,2,"Count tip","N","Setup")',
   'w=input.float(0.5,"Weight",[0.25,0.5],"Weight tip","N","Setup")',
   'on=input.bool(true,"Use","Toggle tip","N","Setup")','plot(n+w)'].join('\n'),{Count:12,Weight:0.25});
  assert.deepEqual(r.inputs.map(q=>[q.min,q.max,q.step,q.tip,q.line,q.group]),[[1,9,2,'Count tip','N','Setup'],[null,null,null,'Weight tip','N','Setup'],[null,null,null,'Toggle tip','N','Setup']]);
  assert.equal(r.plots[0].v[0],9.25);
 });
 test('choices cannot be combined with numeric bounds v'+v,()=>{
  for(const field of ['minval','maxval','step'])assert.throws(()=>run(v,'plot(input.int(2,"A",options=[1,2],'+field+'=1))'),/options.*(minval|maxval|step)/);
 });
}
test('active follows the controlling value without replacing the disabled value',()=>{
 const body='on=input.bool(false,"Show")\nn=input.int(3,"Count",active=on)\nw=input.float(1.0,"Weight",active=not on)\nplot(n+w)';
 for(const Show of [false,true]){
  const r=run(6,body,{Show,Count:5,Weight:2});
  assert.deepEqual(r.inputs.slice(1).map(q=>q.active),[Show,!Show]);
  assert.equal(r.plots[0].v[0],7);
  const fields=H.scriptInputs('//@version=6\nindicator("Menu")\n'+body,MS,{inputs:{Show}});
  assert.equal(fields[1].active,Show);
 }
 assert.throws(()=>run(6,'plot(input.int(1,"N",active=1))'),/active.*bool/);
});
for(const v of [5,6])for(const openScripts of [false,true]){
 test('untitled fields retain saved keys and explicit empty titles stay blank v'+v+' editor='+openScripts,()=>{
  const body=['fastLength=input.int(5,inline="pair")','showFast=input.bool(true,"",inline="pair")',
   'slowLength=input.int(20)','tf=input.timeframe("60")','a=input.int(2,"Repeat")','b=input.int(4,"Repeat")',
   'plot(fastLength+slowLength+a+b)'].join('\n');
  const src='//@version='+v+'\nindicator("Names")\n'+body;
  const r=MS.run('pine',src,bars,{baseSec:60,openScripts,inputs:{'Input 1':7,'Input 3':30,Repeat:6,'Repeat ':8}});
  assert.deepEqual(r.inputs.map(q=>q.k),['Input 1','Input 2','Input 3','tf','Repeat','Repeat ']);
  assert.equal(r.plots[0].v[0],51);
  assert.deepEqual(r.inputs.map(q=>q.bare?'':q.label??q.k),['fastLength','','slowLength','tf','Repeat','Repeat']);
  assert.deepEqual(H.scriptInputs(src,MS).map(q=>q.bare?'':q.label??q.k),['fastLength','','slowLength','tf','Repeat','Repeat']);
 });
}
for(const openScripts of [false,true]){
 test('active rejects known simple and series dependencies editor='+openScripts,()=>{
  const check=(body,v=6)=>MS.run('pine','//@version='+v+'\nindicator("Active")\n'+body+'\nplot(1)',bars,{baseSec:60,openScripts});
  for(const expr of ['close>open','bar_index==0','timeframe.isintraday','syminfo.ticker=="X"','not na(close[1])','false and close>1','ta.sma(close,3)>0','input.source(close,"Src")>0']){
   assert.throws(()=>check('n=input.int(1,"N",active='+expr+')'),/active.*input bool.*line 3/);
  }
  for(const def of ['gate=high>low','series bool gate=true','simple bool gate=true','gate=input.bool(true)[1]']){
   assert.throws(()=>check(def+'\ncopy=not gate\nn=input.float(2,active=copy)'),/active.*input bool.*line 5/);
  }
  assert.throws(()=>check('if false\n    n=input.bool(true,active=barstate.islast)'),/active.*input bool/);
  assert.throws(()=>check('n=input.int(1,"N",1,5,1,"Tip","Row","Group",false,display.all,close>open)'),/active.*input bool/);
  assert.throws(()=>check('n=input.int(1,"N",active=true)',5),/active.*v6/);
  const ok=check('mode=input.string("On","Mode")\ngate=mode=="On"\nshow=input.bool(true,"Show")\nn=input.int(1,"N",active=gate and show)');
  assert.equal(ok.inputs.at(-1).active,true);
 });
}
test('enum controls follow active and reject nonboolean flags',()=>{
 const script='enum Style\n    a = "One"\n    b = "Two"\nchoice=input.enum(Style.a,"Choice",active=';
 const r=run(6,script+'false)\nplot(1)');
 assert.equal(r.inputs[0].active,false);
 assert.throws(()=>run(6,script+'1)\nplot(1)'),/active.*bool/);
});
