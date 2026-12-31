'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:102,low:99,close:101}));
const defs='enum Side\n    buy = "Buy"\n    sell\nenum Other\n    buy = "Buy"\n';
for(const v of [5,6])for(const openScripts of [false,true]){
 const run=body=>MS.run('pine','//@version='+v+'\nindicator("Enum array")\n'+defs+body+'\nplot(close)',bars,{baseSec:60,openScripts});
 const suffix=' v'+v+' editor='+openScripts;
 test('enum arrays preserve member identity and missing values'+suffix,()=>{
  const r=run(['var array<Side> a=array.new<Side>(1)','a.push(bar_index%2==0?Side.buy:Side.sell)','array.set(a,0,na)',
   'plot(a.last()==Side.buy?1:0)','plot(a.indexof(Side.buy))','plot(a.lastindexof(Side.sell))','plot(na(a.get(0))?1:0)'].join('\n'));
  assert.deepEqual(r.plots.slice(0,4).map(p=>p.v),[[1,0,1,0,1,0],Array(6).fill(1),[-1,2,2,4,4,6],Array(6).fill(1)]);
 });
 test('enum array constructors reject mixed element types'+suffix,()=>{
  for(const expr of ['array.new<Side>(2,Other.buy)','array.new<Side>(0,1)','array.from(Side.buy,Other.buy)','array.from(1,Side.sell)'])
   assert.throws(()=>run('a='+expr),/array.*enum.*line 8/i,expr);
 });
 test('enum writes and searches enforce the original type'+suffix,()=>{
  for(const op of ['a.push(Other.buy)','array.set(a,0,Other.buy)','a.unshift("Buy")','array.insert(a,0,1)','a.fill(Other.buy)','a.includes(Other.buy)','a.indexof(Other.buy)','a.lastindexof(Other.buy)','a.concat(array.new<Other>())'])
   assert.throws(()=>run('a=array.new<Side>(2,Side.buy)\n'+op),/array.*enum.*line 9/i,op);
 });
 test('enum element types survive copy, slicing and clear'+suffix,()=>{
  for(const expr of ['a.copy()','a.slice(0,1)','a'])
   assert.throws(()=>run('a=array.from(Side.buy,Side.sell)\nb='+expr+'\nb.clear()\nb.push(Other.buy)'),/array.*enum.*line 11/i,expr);
 });
}
test('qualified array types preserve library identity',()=>{
 const lib='//@version=6\nlibrary("Signals")\nexport enum Side\n    buy\n    sell';
 const src='//@version=6\nindicator("Linked")\nimport Test/Signals/1 as a\nimport Test/Signals/2 as b\nxs=array.new<a.Side>()\nxs.push(a.Side.sell)\nplot(xs.includes(a.Side.sell)?1:0)';
 const opts={librarySources:{'Test/Signals/1':lib,'Test/Signals/2':lib}};
 assert.deepEqual(MS.run('pine',src,bars,opts).plots[0].v,Array(6).fill(1));
 assert.throws(()=>MS.run('pine',src.replace('push(a.Side','push(b.Side'),bars,opts),/array.*enum/i);
});
for(const v of [5,6])for(const openScripts of [false,true]){
 const run=body=>MS.run('pine','//@version='+v+'\nindicator("Bindings")\n'+defs+body+'\nplot(close)',bars,{baseSec:60,openScripts});
 const suffix=' v'+v+' editor='+openScripts;
 test('declared enum arrays constrain empty constructors and aliases'+suffix,()=>{
  for(const body of ['array<Side> a=array.new<Other>()','array<int> a=array.new<Side>()','array<Side> a=array.new<int>()',
   'array<Side> a=array.from(Other.buy)','a=array.new<Side>()\nb=a\nb:=array.new<Other>()',
   'a=array.new<Side>()\narray<Other> b=a.copy()','a=array.new<Side>(1,Side.buy)\nOther b=array.get(a,0)'])
   assert.throws(()=>run(body),/incompatible enum types/i,body);
  assert.doesNotThrow(()=>run('array<Side> a=na\na:=array.new<Side>()\na.push(Side.buy)\nSide s=a.get(0)'));
 });
 test('typed function parameters and returned enum arrays'+suffix,()=>{
  const fn='clone(array<Side> src) => src.copy()\n';
  assert.throws(()=>run(fn+'a=clone(array.new<Other>())'),/Argument src requires array<Side>/);
  assert.throws(()=>run(fn+'array<Other> b=clone(array.new<Side>())'),/incompatible enum types/i);
  assert.throws(()=>run(fn+'if false\n    a=clone(src=array.new<Other>())'),/Argument src requires array<Side>/);
  assert.doesNotThrow(()=>run(fn+'a=clone(array.new<Side>())\na.push(Side.sell)'));
 });
 test('overloaded enum array functions use the declared element type'+suffix,()=>{
  const r=run('pick(array<Side> xs) => 1\npick(array<Other> xs) => 2\nplot(pick(array.new<Side>()))\nplot(pick(array.new<Other>()))');
  assert.deepEqual(r.plots.slice(0,2).map(p=>p.v),[Array(6).fill(1),Array(6).fill(2)]);
 });
}
test('imported enum array annotations retain module identity',()=>{
 const lib='//@version=6\nlibrary("Signals")\nexport enum Side\n    buy\n    sell';
 const src='//@version=6\nindicator("Linked array")\nimport Test/Signals/1 as a\nimport Test/Signals/2 as b\narray<a.Side> xs=array.new<a.Side>()\ncount(array<a.Side> x) => x.size()\nplot(count(xs))';
 const opts={librarySources:{'Test/Signals/1':lib,'Test/Signals/2':lib}};
 assert.deepEqual(MS.run('pine',src,bars,opts).plots[0].v,Array(6).fill(0));
 assert.throws(()=>MS.run('pine',src.replace('array<a.Side> xs','array<b.Side> xs'),bars,opts),/incompatible enum types/i);
 assert.throws(()=>MS.run('pine',src.replace('count(array<a.Side>','count(array<b.Side>'),bars,opts),/Argument x requires array/);
});
