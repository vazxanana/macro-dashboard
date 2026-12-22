'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:12},(_,i)=>({time:1704067200+i*60,open:100+i,high:101+i,low:99+i,close:100+i}));
const libKey='fixture/Sample/1',otherKey='fixture/Sample/2',relayKey='fixture/Relay/1';
const fixture=`//@version=6
library("Samples")
type Internal
    float value
export type Public
    float value
method scaled(Internal self, float multiplier = 2.0) => self.value * multiplier
method bias(Public self, float offset = 3.0) => self.value + offset
export sample(float x) =>
    Internal p = Internal.new(x)
    p.scaled()
export method decorated(Public self) => self.bias(offset = 5.0)
export full(float x) =>
    Public p = Public.new(x)
    p.decorated()
`;
const libraries={[libKey]:fixture,[otherKey]:fixture.replace('= 2.0','= 4.0')};
const run=(code,sources=libraries)=>MS.run('pine','//@version=6\nindicator("Private methods")\n'+code,bars,{baseSec:60,librarySources:sources}).plots.map(o=>o.v);
test('exported helpers call private methods on private and exported library-owned objects',()=>{
 const plots=run(`import fixture/Sample/1 as first
import fixture/Sample/2 as next
p = first.Public.new(close)
plot(first.sample(close))
plot(next.sample(close))
plot(p.decorated())
plot(first.decorated(p))
plot(first.full(close))`);
 assert.deepEqual(plots,[bars.map(b=>b.close*2),bars.map(b=>b.close*4),...Array(3).fill(bars.map(b=>b.close+5))]);
});
test('a private method is inaccessible through alias, consumer receiver or a transitive importer',()=>{
 assert.throws(()=>run('import fixture/Sample/1 as a\np = a.Public.new(close)\nplot(a.bias(p))'),/Library export not found/);
 assert.throws(()=>run('import fixture/Sample/1 as a\np = a.Public.new(close)\nplot(p.bias())'),/Unknown function|not supported/);
 assert.throws(()=>run('import fixture/Sample/1 as a\nplot(a.Internal.new(1.0))'),/Library export not found/);
 const intro='//@version=6\nimport fixture/Sample/1 as a\nlibrary("Relay")\n';
 let linked={...libraries,[relayKey]:intro+'export visible(a.Public p) => p.decorated()'};
 const chart='import fixture/Sample/1 as a\nimport fixture/Relay/1 as relay\np = a.Public.new(close)\nplot(relay.visible(p))';
 assert.deepEqual(run(chart,linked),[bars.map(b=>b.close+5)]);
 linked[relayKey]=intro+'export visible(a.Public p) => p.bias()';
 assert.throws(()=>run(chart,linked),/Unknown function|not supported/);
});
test('method overload privacy is bound to the receiver and cannot be widened by another export',()=>{
 const mixed='method read(Public self, float factor) => self.value * factor\nexport method read(Public self) => self.value';
 assert.throws(()=>run('import fixture/Sample/1 as a\nplot(a.sample(close))',{[libKey]:fixture+mixed}),/Mixed private and exported library overloads/);
 const distinct='method read(Internal self) => self.value * 2.0\nexport method read(Public self) => self.value';
 assert.deepEqual(run('import fixture/Sample/1 as a\np=a.Public.new(close)\nplot(p.read())',{[libKey]:fixture+distinct}),[bars.map(b=>b.close)]);
 assert.doesNotThrow(()=>run('import fixture/Sample/1 as a\nplot(a.sample(close))',{[libKey]:fixture+'\nmethod probe(float x) => x'}),'a library may add a method to a built-in type');
});
test('a consumer-defined method with the same name does not replace the owning library helper',()=>{
 const code=`import fixture/Sample/1 as a
method bias(a.Public self) => 999.0
p = a.Public.new(close)
plot(p.bias())
plot(a.full(close))`;
 assert.deepEqual(run(code),[bars.map(()=>999),bars.map(b=>b.close+5)]);
});
test('existing explicitly exported methods on exported enum receivers still work',()=>{
 const library='//@version=6\nlibrary("Public enumeration")\nexport enum Choice\n    a = "One"\nexport method numeric(Choice self) => 7';
 const report=run('import fixture/Sample/1 as a\nc = a.Choice.a\nplot(c.numeric())\nplot(a.numeric(c))',{[libKey]:library});
 assert.deepEqual(report,[bars.map(()=>7),bars.map(()=>7)]);
});
