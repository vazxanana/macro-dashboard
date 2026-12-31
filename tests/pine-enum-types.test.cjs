'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script');
const data=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100}));
const enums='enum Side\n    buy = "Long"\n    sell\nenum Other\n    buy = "Long"\n';
for(const v of [5,6])for(const openScripts of [false,true]){
 const run=body=>MS.run('pine','//@version='+v+'\nindicator("Enum")\n'+body,data,{openScripts,baseSec:60});
 test('distinct enum types cannot compare v'+v+' editor='+openScripts,()=>{
  for(const expr of ['Side.buy==Other.buy','Side.buy!=Other.buy','input.enum(Side.buy)==Other.buy']){
   assert.throws(()=>run(enums+'plot('+expr+'?1:0)'),/different enum types.*line 8/);
  }
  assert.throws(()=>run(enums+'s=switch Side.buy\n    Other.buy => 1\n    => 0\nplot(s)'),/different enum types/);
  assert.deepEqual(run(enums+'plot(Side.buy==Side.buy and Side.buy!=Side.sell?1:0)').plots[0].v,Array(6).fill(1));
 });
 test('enum names cannot shadow built-ins v'+v+' editor='+openScripts,()=>{
  for(const name of ['ta','polyline','syminfo','int','strategy','array'])assert.throws(()=>run('enum '+name+'\n    item\nplot(1)'),/enum.*built-in.*line 3/i);
  assert.doesNotThrow(()=>run('enum Syminfo\n    item\nplot(1)'));
 });
 test('enum titles from constant strings v'+v+' editor='+openScripts,()=>{
  const r=run('const string prefix="Go "\nconst string suffix=prefix+"short"\nenum Signal\n    buy=prefix+"long"\n    sell=suffix\n    wait\ns=input.enum(Signal.buy)\nplot(str.tostring(s)=="Go long"?1:0)');
  assert.deepEqual(r.inputs[0].options,['Go long','Go short','wait']);
  assert.equal(r.plots[0].v[0],1);
  assert.throws(()=>run('enum Signal\n    buy=syminfo.ticker\nplot(1)'),/constant string.*line 4/);
 });
}
for(const v of [5,6])for(const openScripts of [false,true]){
 const run=body=>MS.run('pine','//@version='+v+'\nindicator("Bindings")\n'+enums+body+'\nplot(1)',data,{openScripts,baseSec:60});
 test('typed and inferred enum bindings reject other enum types v'+v+' editor='+openScripts,()=>{
  for(const code of ['Side choice=Other.buy','var Side choice=na\nchoice:=Other.buy','choice=input.enum(Side.buy)\nif false\n    choice:=Other.buy','choice=Side.buy\ncopy=choice\ncopy:=Other.buy'])
   assert.throws(()=>run(code),/incompatible enum types/i,code);
  assert.doesNotThrow(()=>run('var Side choice=na\nchoice:=Side.buy\nif true\n    choice=Other.buy\n    choice:=Other.buy\nchoice:=Side.sell'));
 });
 test('conditional branches keep one enum type v'+v+' editor='+openScripts,()=>{
  for(const code of ['x=true?Side.sell:Other.buy','Side x=if true\n    Other.buy\nelse\n    Other.buy','x=if true\n    Side.sell\nelse\n    Other.buy','x=switch bar_index\n    0 => Side.buy\n    => Other.buy'])
   assert.throws(()=>run(code),/incompatible enum types/i,code);
  const r=run('Side x=bar_index%2==0?Side.sell:Side.buy\nplot(x==Side.buy?1:0)');
  assert.deepEqual(r.plots[0].v,[0,1,0,1,0,1]);
 });
}
test('imported enum inputs preserve the declared library type',()=>{
 const lib='//@version=6\nlibrary("Signals")\nexport enum Side\n    buy = "Buy"\n    sell = "Sell"';
 const src='//@version=6\nindicator("Imported")\nimport Test/Signals/1 as a\nimport Test/Signals/2 as b\na.Side choice=input.enum(a.Side.buy,"Side",options=[a.Side.sell,a.Side.buy])\nplot(choice==a.Side.sell?1:0)';
 const opts={librarySources:{'Test/Signals/1':lib,'Test/Signals/2':lib},inputs:{Side:'Sell'}};
 const r=MS.run('pine',src,data,opts);
 assert.deepEqual(r.inputs[0].options,['Sell','Buy']);
 assert.deepEqual(r.plots[0].v,Array(6).fill(1));
 assert.throws(()=>MS.run('pine',src.replace('a.Side choice','b.Side choice'),data,opts),/incompatible enum types/i);
});
for(const v of [5,6])for(const openScripts of [false,true]){
 const run=body=>MS.run('pine','//@version='+v+'\nindicator("Function bindings")\n'+enums+body+'\nplot(1)',data,{openScripts,baseSec:60});
 test('typed enum function results propagate across calls v'+v+' editor='+openScripts,()=>{
  const defs='pass(Side s) => s\nflip(Side s) =>\n    if s==Side.buy\n        Side.sell\n    else\n        Side.buy\n';
  for(const expr of ['pass(Side.sell)','flip(Side.buy)','pass(flip(Side.sell))'])
   assert.throws(()=>run(defs+'Other bad='+expr),/incompatible enum types/i);
  assert.throws(()=>run('bad(bool b) =>\n    switch b\n        true => Side.buy\n        => Other.buy\nx=bad(true)'),/incompatible enum types/i);
  const r=run(defs+'Side x=pass(flip(Side.buy))\nplot(x==Side.sell?1:0)');
  assert.deepEqual(r.plots[0].v,Array(6).fill(1));
 });
 test('typed enum arguments are checked without execution v'+v+' editor='+openScripts,()=>{
  const def='sign(Side s) => s==Side.buy?1:-1\n';
  for(const call of ['sign(Other.buy)','sign(s=Other.buy)','sign(input.enum(Other.buy))'])
   assert.throws(()=>run(def+'plot(false?'+call+':0)'),/Argument s requires Side.*line 9/);
  assert.throws(()=>run('sign(Side s=Other.buy) => 1'),/Argument s requires Side.*line 8/);
  const r=run(def+'sign(Other s) => 2\nplot(sign(Other.buy))');
  assert.deepEqual(r.plots[0].v,Array(6).fill(2));
 });
}
test('linked function results carry the exporting module enum identity',()=>{
 const lib='//@version=6\nlibrary("Signals")\nexport enum Side\n    buy\n    sell\nexport choose(bool up) => up ? Side.buy : Side.sell';
 const src='//@version=6\nindicator("Linked result")\nimport Test/Signals/1 as a\nimport Test/Signals/2 as b\na.Side choice=a.choose(true)\nplot(choice==a.Side.buy?1:0)';
 const opts={librarySources:{'Test/Signals/1':lib,'Test/Signals/2':lib}};
 assert.deepEqual(MS.run('pine',src,data,opts).plots[0].v,Array(6).fill(1));
 assert.throws(()=>MS.run('pine',src.replace('a.Side choice','b.Side choice'),data,opts),/incompatible enum types/i);
});
test('incompatible enum function comparisons fail even in an unused branch',()=>{
 const code='//@version=6\nindicator("Unreachable")\n'+enums+'pass(Side s) => s\nplot(false and pass(Side.buy)==Other.buy?1:0)';
 assert.throws(()=>MS.run('pine',code,data),/different enum types.*line 9/);
});
