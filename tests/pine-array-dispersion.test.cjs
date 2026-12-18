'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const P=require('../assets/ms-script.js');
const bars=Array.from({length:16},(_,i)=>({time:1704067200+i*60,open:100+i,high:102+i,low:99+i,close:101+i,volume:10}));
const run=(body,B=bars,engine=P)=>engine.run('pine','//@version=6\nindicator("Array dispersion")\n'+body,B,{baseSec:60});
function near(actual,expected){assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<1e-11,`expected ${expected}, got ${actual}`);}
test('array population and sample dispersion ignore missing values',()=>{
 const code=`observed = array.from(1.0,2.0,na,5.0)
plot(array.variance(observed))
plot(observed.variance(biased=false))
plot(array.stdev(id=observed,biased=false))
plot(observed.stdev())`;
 const r=run(code);
 const expected=[26/9,13/3,Math.sqrt(13/3),Math.sqrt(26/9)];
 r.plots.forEach((plot,i)=>plot.v.forEach(x=>near(x,expected[i])));
});

test('covariance keeps index pairs, supports method and named operands and retains direction',()=>{
 const code=`left = array.from(1.0,2.0,na,5.0)
right = array.from(9.0,7.0,10.0,na)
plot(array.covariance(id1=left,id2=right))
plot(left.covariance(id2=right,biased=false))
plot(left.covariance(left))
plot(left.covariance(array.from(9.0,7.0,10.0)))`;
 const expected=[-.5,-1,26/9,null];
 for(const [i,p] of run(code).plots.entries())p.v.forEach(x=>expected[i]===null?assert.equal(x,null):near(x,expected[i]));
});

test('empty, all-na, and insufficient sample produce missing outputs',()=>{
 const code=`missing = array.new_float(2)
one = array.from(5.0,na)
flat = array.from(3.0,3.0,na)
plot(missing.variance())
plot(array.stdev(array.new_float()))
plot(one.variance())
plot(one.stdev(false))
plot(one.covariance(missing))
plot(flat.stdev(false))`;
 assert.deepEqual(run(code).plots.map(p=>p.v[0]),[null,null,0,null,null,0]);
 assert.throws(()=>run('plot(array.variance(array.from("x","y")))'),/Numeric array required/);
 assert.throws(()=>run('plot(array.stdev(array.from(1.0,2.0),biased=1))'),/boolean biased flag/);
});

test('centered calculation remains stable at high price offsets and does not mutate the array',()=>{
 const code=`wide = array.from(1000000000000.125,1000000000000.25,1000000000000.375)
plot(wide.variance())
plot(wide.get(0))
var window = array.new_float(0)
window.push(close)
if window.size() > 4
    window.shift()
plot(window.stdev())`;
 const sandbox={window:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/ms-script.js'),'utf8'),sandbox);
 const plots=run(code,bars,sandbox.window.MS_SCRIPT).plots;
 plots[0].v.forEach(x=>near(x,1/96));
 assert.equal(plots[1].v[0],1000000000000.125);
 near(plots[2].v.at(-1),Math.sqrt(1.25));
});
