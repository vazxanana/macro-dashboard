'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
const defs='enum Side\n    buy = "Buy"\n    sell\nenum Signal\n    buy = "Buy"\n    flat\n';
for(const v of [5,6])for(const openScripts of [false,true]){
 const src='//@version='+v+'\nindicator("Map")\n'+defs+'m=map.new<Side,Signal>()\n';
 const run=body=>MS.run('pine',src+body+'\nplot(close)',bars,{baseSec:60,openScripts});
 const suffix=' v'+v+' editor='+openScripts;
 test('map.put returns the displaced value, including zero, and na for new keys'+suffix,()=>{
  const r=run(['n=map.new<int,float>()','first=n.put(0,0)','old=map.put(value=12.5,key=0,id=n)',
   'plot(na(first)?1:0)','plot(old)','plot(map.put(n,0,5))','plot(n.get(0))',
   'm.put(Side.buy,Signal.flat)','Signal prev=m.put(Side.buy,Signal.buy)',
   'plot(prev==Signal.flat?1:0)','plot(m.get(Side.buy)==Signal.buy?1:0)'].join('\n'));
  assert.deepEqual(r.plots.slice(0,6).map(p=>p.v[0]),[1,0,12.5,5,1,1]);
 });
 test('map.put result carries the value enum type'+suffix,()=>{
  assert.throws(()=>run('Side prev=map.put(m,Side.sell,Signal.buy)'),/incompatible enum types/i);
 });
 test('enum map replacement keeps key order and independent snapshots'+suffix,()=>{
  const r=run(['m.put(Side.sell,Signal.buy)','map.put(m,Side.buy,Signal.flat)','before=m.values()',
   'map.put(id=m,key=Side.sell,value=Signal.flat)','keys=m.keys()','after=m.values()',
   'plot(keys.get(0)==Side.sell?1:0)','plot(before.first()==Signal.buy?1:0)','plot(after.first()==Signal.flat?1:0)',
   'plot(m.size())','plot(m.remove(Side.sell)==Signal.flat?1:0)','plot(m.contains(Side.sell)?1:0)','plot(na(m.get(Side.sell))?1:0)'].join('\n'));
  assert.deepEqual(r.plots.slice(0,7).map(p=>p.v[0]),[1,1,1,2,1,0,1]);
 });
 test('enum map key and value types are independent'+suffix,()=>{
  for(const op of ['m.put(Signal.buy,Signal.flat)','m.put(Side.sell,Side.buy)','map.put(m,"Buy",Signal.buy)','m.put(Side.buy,1)','m.get(Signal.buy)','m.contains(Signal.buy)','m.remove(Signal.flat)'])
   assert.throws(()=>run(op),/map.*enum.*line 10/i,op);
 });
 test('empty copies, merges and snapshots retain enum types'+suffix,()=>{
  for(const op of ['c=map.copy(m)\nc.put(Side.sell,Side.buy)','m.put_all(map.new<Side,Side>())','map.put_all(m,map.new<Signal,Signal>())'])
   assert.throws(()=>run(op),/map.*enum/i,op);
  for(const op of ['a=m.keys()\na.push(Signal.buy)','a=m.values()\na.push(Side.sell)'])
   assert.throws(()=>run(op),/array.*enum/i,op);
  assert.doesNotThrow(()=>run('c=m.copy()\nc.put(Side.sell,Signal.flat)\nm.put_all(c)'));
 });
}
test('imported enum map types remain distinct across library versions',()=>{
 const lib='//@version=6\nlibrary("Signals")\nexport enum Side\n    buy\n    sell';
 const src='//@version=6\nindicator("Linked")\nimport Test/Signals/1 as a\nimport Test/Signals/2 as b\nm=map.new<a.Side,b.Side>()\nm.put(a.Side.buy,b.Side.sell)\nplot(m.get(a.Side.buy)==b.Side.sell?1:0)';
 const opts={librarySources:{'Test/Signals/1':lib,'Test/Signals/2':lib}};
 assert.deepEqual(MS.run('pine',src,bars,opts).plots[0].v,Array(6).fill(1));
 assert.throws(()=>MS.run('pine',src.replace('put(a.Side','put(b.Side'),bars,opts),/map.*enum/i);
 const typed=src.replace('m=map.new','map<a.Side,b.Side> m=map.new');
 assert.doesNotThrow(()=>MS.run('pine',typed,bars,opts));
 assert.throws(()=>MS.run('pine',typed.replace('map<a.Side,b.Side>', 'map<b.Side,b.Side>'),bars,opts),/incompatible enum types/i);
});
for(const v of [5,6])for(const openScripts of [false,true]){
 const src='//@version='+v+'\nindicator("Map types")\n'+defs;
 const run=body=>MS.run('pine',src+body+'\nplot(close)',bars,{baseSec:60,openScripts});
 const suffix=' v'+v+' editor='+openScripts;
 const init='map<Side, Signal> m=map.new<Side,Signal>()\n';
 test('typed enum map declarations, copies and snapshots'+suffix,()=>{
  for(const body of ['map<Signal,Signal> n=m','map<Side,Side> n=m.copy()','m:=map.new<int,Signal>()','map<Side,int> n=map.copy(m)','Side a=m.get(Side.buy)','Side a=map.remove(m,Side.sell)','array<Signal> a=m.keys()','array<Side> a=map.values(m)'])
   assert.throws(()=>run(init+body),/incompatible enum types/i,body);
  assert.doesNotThrow(()=>run('map<Side, Signal> n=na\nn:=map.new<Side,Signal>()\nmap<Side,Signal> b=n.copy()'));
 });
 test('typed map function parameter and return'+suffix,()=>{
  const fn='clone(map<Side, Signal> src) => src.copy()\n';
  assert.doesNotThrow(()=>run(fn+init+'c=clone(m)'));
  assert.throws(()=>run(fn+'if false\n    c=clone(src=map.new<Side,Side>())'),/Argument src requires map/);
  assert.throws(()=>run(fn+init+'map<Signal,Signal> c=clone(m)'),/incompatible enum types/i);
 });
 test('map enum overloads distinguish key and value'+suffix,()=>{
  const fn='pick(map<Side,Signal> m) => 1\npick(map<Signal,Signal> m) => 2\npick(map<Side,Side> m) => 3\n';
  const r=run(fn+init+'plot(pick(m))\nplot(pick(map.new<Signal,Signal>()))\nplot(pick(map.new<Side,Side>()))');
  assert.deepEqual(r.plots.slice(0,3).map(p=>p.v[0]),[1,2,3]);
 });
 test('map iteration checks both fields even when empty'+suffix,()=>{
  const loop='for [key, value] in m\n    ';
  for(const statement of ['Signal s=key','Side s=value'])
   assert.throws(()=>run(init+loop+statement),/incompatible enum types/i);
  const r=run(init+'m.put(Side.buy,Signal.flat)\nn=0\n'+loop+'n+=key==Side.buy and value==Signal.flat?1:0\nplot(n)');
  assert.deepEqual(r.plots[0].v,Array(6).fill(1));
 });
}
for(const version of [5,6])for(const openScripts of [false,true]){
 const src='//@version='+version+'\nindicator("Enum chains")\n'+defs+'m=map.new<Side,Signal>()\nm.put(Side.buy,Signal.flat)\n';
 const run=body=>MS.run('pine',src+body+'\nplot(close)',bars,{baseSec:60,openScripts});
 const suffix=' v'+version+' editor='+openScripts;
 test('chained map and array reads preserve enum type'+suffix,()=>{
  const ops=['m.copy().values().get(0)','map.values(m).copy().first()','m.copy().get(Side.buy)','m.values().slice(0,1).last()','array.new<Signal>(1,Signal.flat).first()'];
  for(const op of ops){
   assert.deepEqual(run('Signal s='+op+'\nplot(s==Signal.flat?1:0)').plots[0].v,Array(6).fill(1));
   assert.throws(()=>run('if false\n    Side s='+op),/incompatible enum types/i,op);
  }
  assert.throws(()=>run('plot(m.keys().first()==Signal.buy?1:0)'),/different enum types/i);
 });
 test('typed methods pass enum identity along a chain'+suffix,()=>{
  const fn='method snapshot(map<Side,Signal> self) => self.values()\nmethod pick(array<Signal> self, Signal fallback) => self.size()>0?self.first():fallback\n';
  const call='m.copy().snapshot().pick(Signal.buy)';
  assert.deepEqual(run(fn+'Signal s='+call+'\nplot(s==Signal.flat?1:0)').plots[0].v,Array(6).fill(1));
  assert.throws(()=>run(fn+'Side s='+call),/incompatible enum types/i);
  for(const arg of ['Side.sell','fallback=Side.sell'])
   assert.throws(()=>run(fn+'if false\n    s=m.snapshot().pick('+arg+')'),/Argument fallback requires Signal/i);
 });
 test('chained overloads with distinct enum receivers'+suffix,()=>{
  const fn='method readOne(array<Side> self) => self.first()\nmethod readOne(array<Signal> self) => self.first()\n';
  const r=run(fn+'Side k=m.keys().readOne()\nSignal v=m.values().readOne()\nplot(k==Side.buy and v==Signal.flat?1:0)');
  assert.deepEqual(r.plots[0].v,Array(6).fill(1));
  assert.throws(()=>run(fn+'Side bad=m.values().readOne()'),/incompatible enum types/i);
 });
}
test('extra method parameters leave the editor built-in get result intact',()=>{
 const src='//@version=6\nindicator("Overload")\n'+defs+'method get(array<Signal> self, int i, Side other) => other\nm=map.new<Side,Signal>()\nm.put(Side.buy,Signal.flat)\nSignal s=m.values().get(0)\nplot(s==Signal.flat?1:0)';
 assert.deepEqual(MS.run('pine',src,bars,{openScripts:true}).plots[0].v,Array(6).fill(1));
});
