'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
test('typed custom object methods mutate only the intended object and support default arguments',()=>{
 const source='//@version=6\nindicator("Methods")\ntype Counter\n    int value = 0\nmethod bump(Counter self, int amount = 2) =>\n    self.value += amount\n    self.value\nvar Counter a=Counter.new()\nvar Counter b=Counter.new(10)\nplot(a.bump())\nplot(b.bump(amount=3))';
 assert.deepEqual(MS.run('pine',source,B).plots.map(p=>p.v),[[2,4,6,8,10,12],[13,16,19,22,25,28]]);
 assert.throws(()=>MS.run('pine',source.replace('amount=3','amount="bad"'),B),/requires int/);
});
test('function parameter declarations preserve names, defaults and explicit types',()=>{
 const source='//@version=6\nindicator("Params")\nf(float a, int b=2) => a*b\nplot(f(close))\nplot(f(close,b=3))';
 assert.deepEqual(MS.run('pine',source,B).plots.map(p=>p.v),[B.map(b=>b.close*2),B.map(b=>b.close*3)]);
 assert.throws(()=>MS.run('pine',source.replace('f(close,b=3)','f(b=3)'),B),/Missing argument a/);
});
test('enum members have stable identity, display titles and distinct types',()=>{
 const source='//@version=6\nindicator("Enum")\nenum Side\n    bull = "Buy"\n    bear = "Sell"\nenum Other\n    bull = "Buy"\nvar Side old = Side.bull\nside=bar_index%2==0?Side.bull:Side.bear\nplot(side==old?1:0)\nplot(str.tostring(side)=="Buy"?1:0)\nplot(Side.bull==Other.bull?1:0)';
 assert.throws(()=>MS.run('pine',source,B),/different enum types.*line 12/);
 assert.deepEqual(MS.run('pine',source.slice(0,source.lastIndexOf('plot(')),B).plots.map(p=>p.v),[[1,0,1,0,1,0],[1,0,1,0,1,0]]);
});
