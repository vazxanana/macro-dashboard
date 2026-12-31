'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
const libs={'Owner/Counter/1':'//@version=6\nlibrary("Counter")\nexport type Counter\n    int value = 0\nexport enum Side\n    buy = "Buy"\n    sell = "Sell"\nexport method bump(Counter self, int amount=1) =>\n    self.value += amount\n    self.value\nexport make(int initial) => Counter.new(initial)\nexport choose(bool up) => up?Side.buy:Side.sell'};
test('exported type constructors, methods, functions and enums resolve via pinned library namespaces',()=>{
 const code='//@version=6\nindicator("Linked types")\nimport Owner/Counter/1 as c\nvar c.Counter first = c.Counter.new(10)\nvar second = c.make(0)\nplot(first.bump())\nplot(second.bump(2))\nplot(c.choose(bar_index%2==0)==c.Side.buy?1:0)';
 assert.deepEqual(MS.run('pine',code,B,{librarySources:libs}).plots.map(p=>p.v),[[11,12,13,14,15,16],[2,4,6,8,10,12],[1,0,1,0,1,0]]);
});
test('independent library versions have separate type and enum identities',()=>{
 const code='//@version=6\nindicator("Versions")\nimport Owner/Counter/1 as a\nimport Owner/Counter/2 as b\nvar x=a.Counter.new(0)\nvar y=b.Counter.new(100)\nplot(x.bump())\nplot(y.bump())\nplot(a.Side.buy==b.Side.buy?1:0)';
 const opts={librarySources:{...libs,'Owner/Counter/2':libs['Owner/Counter/1']}};
 assert.throws(()=>MS.run('pine',code,B,opts),/different enum types.*line 9/);
 assert.deepEqual(MS.run('pine',code.slice(0,code.lastIndexOf('plot(')),B,opts).plots.map(p=>p.v),[[1,2,3,4,5,6],[101,102,103,104,105,106]]);
});
test('unexported types cannot be constructed from the importing script',()=>{
 const src='indicator("Private")\nimport Owner/Counter/1 as c\nvar x=c.Hidden.new()\nplot(close)';
 assert.throws(()=>MS.run('pine',src,B,{librarySources:{'Owner/Counter/1':'library("x")\ntype Hidden\n    int value=0\nexport f() => 1'}}),/Library export not found/);
});
test('legacy nested function-only imports still work',()=>{
 const code='indicator("Nested")\nimport Owner/A/1 as a\nplot(a.f(close))';
 const librarySources={'Owner/A/1':'library("A")\nimport Owner/B/1 as b\nexport f(float x) => b.g(x)+1','Owner/B/1':'library("B")\nexport g(float x) => x*2'};
 assert.deepEqual(MS.run('pine',code,B,{librarySources}).plots[0].v,B.map(b=>2*b.close+1));
});
