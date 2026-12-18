'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:48},(_,i)=>{
  const close=100+i*.5,open=100+i*.25;
  return {time:1704067200+i*60,open,high:Math.max(open,close)+1,low:open-.5,close,volume:5};
});
const library=`//@version=6
library("Fixture")
BASE = 2
const float SCALE = BASE * 1.25
const color TINT = color.blue
export type Measure
    float value = SCALE
export enum Step
    one = "One"
export method read(Measure self, float bias = BASE) => self.value + bias
export shifted(float x, float bias = SCALE) => x + bias
export shadow(float SCALE) =>
    float BASE = SCALE
    BASE += 1.0
    BASE
export cnt() =>
    var int n = 0
    n += 1
    n + BASE
// Local library chart illustration is not attached to the importing script.
plot(shifted(close), "Library own chart", color=TINT)
`;
const ref1='fixture/Measure/1',ref2='fixture/Measure/2';
const linked={[ref1]:library,[ref2]:library.replace('BASE = 2','BASE = 3')};
const run=(script,libraries=linked)=>MS.run('pine','//@version=6\nindicator("Import fixture")\n'+script,bars,{librarySources:libraries});
test('module constants and method aliases retain isolated versions, defaults and state',()=>{
 const report=run(`import fixture/Measure/1 as f
import fixture/Measure/2 as g
float SCALE = 1000.0
var f.Measure p = f.Measure.new()
var g.Measure q = g.Measure.new(5.0)
plot(f.shifted(close), "shifted")
plot(g.shifted(close), "second version")
plot(f.read(p, bias=3.5), "alias call")
plot(q.read(), "dot call")
plot(100 * f.cnt() + f.cnt(), "separate call states")
plot(SCALE, "chart symbol")
plot(f.shadow(11.0), "local shadow")
`);
 const plots=Object.fromEntries(report.plots.map(p=>[p.title,p.v]));
 assert.equal(report.plots.length,7);
 assert.deepEqual(plots.shifted,bars.map(b=>b.close+2.5));
 assert.deepEqual(plots['second version'],bars.map(b=>b.close+3.75));
 assert.deepEqual(plots['alias call'],bars.map(()=>6));
 assert.deepEqual(plots['dot call'],bars.map(()=>8));
 assert.deepEqual(plots['separate call states'],bars.map((_,i)=>101*(i+3)));
 assert.deepEqual(plots['chart symbol'],bars.map(()=>1000));
 assert.deepEqual(plots['local shadow'],bars.map(()=>12));
});
test('pure library constants may shadow script series without crossing the boundary',()=>{
 const src='import '+ref1+' as c\nplot(c.readLocal(close))\nplot(close)';
 const lib=`library("Literal")
close = 8
const bool ENABLED = true
const int EDGE = (ENABLED and close > 2) ? close + 2 : 0
export readLocal(float base) => base + EDGE
`;
 const got=run(src,{[ref1]:lib}).plots;
 assert.deepEqual(got[0].v,bars.map(b=>b.close+10));
 assert.deepEqual(got[1].v,bars.map(b=>b.close));
});
test('pinned libraries cannot use market/time-dependent globals, inputs, and arbitrary global calls',()=>{
 const src='import '+ref1+' as c\nplot(c.f())';
 for(const statement of ['SCALE=close','SCALE=input.int(2)','var int SCALE=2','series int SCALE=2','SCALE=array.new_int(1)','SCALE=ta.sma(close,4)','SCALE=true?1:close','request.security("X","60",close)','const int SCALE=1.5']){
   assert.throws(()=>run(src,{[ref1]:`library("X")\n${statement}\nexport f()=>SCALE`}),/immutable scalar|does not match/);
 }
 assert.throws(()=>run(src,{[ref1]:'export f()=>1'}),/exactly one library/);
 assert.throws(()=>run(src,{[ref1]:'library("X")\nstrategy("Invalid")\nexport f()=>1'}),/immutable scalar/);
});
test('private constants cannot be imported or mutated, even when names collide',()=>{
 assert.throws(()=>run('import '+ref1+' as c\nplot(c.BASE)'),/Library export not found/);
 const lib='library("Readonly")\nBASE=2\nexport f() =>\n    BASE := 4\n    BASE';
 const src='import '+ref1+' as c\nBASE=1000\nplot(c.f())';
 assert.throws(()=>run(src,{[ref1]:lib}),/Cannot reassign immutable library constant BASE/);
 const cond='library("Readable")\nBASE=2\nexport f() =>\n    BASE := if true\n        4\n    BASE';
 assert.throws(()=>run(src,{[ref1]:cond}),/Cannot reassign immutable library constant BASE/);
});
