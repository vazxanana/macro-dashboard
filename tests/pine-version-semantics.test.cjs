'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script.js');
const bars=(seconds=60,length=12)=>Array.from({length},(_,i)=>({time:1704067200+i*seconds,open:100+i,high:102+i,low:99+i,close:101+i,volume:20}));
const run=(version,body,opts={},librarySources)=>P.run('pine','//@version='+version+'\n'+body,bars(opts.baseSec),{...opts,librarySources});

test('v5 evaluates both operands exactly once; v6 short circuits rolling state',()=>{
 const source=`indicator("Versioned boolean")
keepAnd = bar_index % 2 == 0 and ta.cum(1) > 4
keepOr = bar_index % 2 == 0 or ta.cum(1) > 4
plot(keepAnd ? 1 : 0)
plot(keepOr ? 1 : 0)`;
 const v5=run(5,source).plots.map(p=>p.v),v6=run(6,source).plots.map(p=>p.v);
 assert.deepEqual(v5[0].slice(0,10),[0,0,0,0,1,0,1,0,1,0]);
 assert.deepEqual(v5[1].slice(0,10),[1,0,1,0,1,1,1,1,1,1]);
 assert.deepEqual(v6[0].slice(0,10),[0,0,0,0,0,0,0,0,1,0]);
 assert.deepEqual(v6[1].slice(0,10),[1,0,1,0,1,0,1,0,1,1]);
});

test('an imported v5 function keeps v5 evaluation inside a v6 caller',()=>{
 const lib='//@version=5\nlibrary("Legacy")\nexport gate(bool allow) => allow and ta.cum(1)>4';
 const r=run(6,'indicator("Import")\nimport fixture/Legacy/1 as old\nplot(old.gate(bar_index % 2 == 0) ? 1 : 0)',{}, {'fixture/Legacy/1':lib});
 assert.deepEqual(r.plots[0].v.slice(0,8),[0,0,0,0,1,0,1,0]);
});

test('a rolling condition changes actual strategy entry bars only as the version calls for',()=>{
 const code='strategy("Version-sensitive trade")\nif bar_index % 2 == 0 and ta.cum(1) > 4 and strategy.position_size == 0\n    strategy.entry("E", strategy.long)\nif strategy.position_size > 0\n    strategy.close("E")';
 assert.equal(run(5,code,{scriptFirst:true}).strategy.trades[0].i,5);
 assert.equal(run(6,code,{scriptFirst:true}).strategy.trades[0].i,9);
});

test('daily period includes the explicit multiplier in v6 without changing intraday minutes',()=>{
 for(const [version,sec,expected] of [[5,86400,'D'],[6,86400,'1D'],[6,900,'15']]){
   const r=run(version,'indicator("Time unit")\nplot(timeframe.period == "'+expected+'" ? 1 : 0)',{baseSec:sec});
   assert.deepEqual(r.plots[0].v,Array(12).fill(1));
 }
});

test('removed v6 when argument reports an actionable error even in an inactive branch',()=>{
 const body='strategy("Legacy guard")\nif false\n    strategy.entry("L",strategy.long,when=true)';
 assert.doesNotThrow(()=>run(5,body,{scriptFirst:true}));
 assert.throws(()=>run(6,body,{scriptFirst:true}),/when argument is not available in Pine v6.*if block.*line 4/i);
});

test('v6 diagnoses direct literal history; normal variable history still works',()=>{
 const code='indicator("History")\nplot((10)[1])';
 assert.doesNotThrow(()=>run(5,code));
 assert.throws(()=>run(6,code),/history index on a literal/);
 const variable=run(6,'indicator("History")\nlevel=10\nplot(level[1])');
 assert.deepEqual(variable.plots[0].v,[null,...Array(11).fill(10)]);
});

// https://www.tradingview.com/pine-script-docs/migration-guides/to-pine-version-6/#dynamic-for-loop-boundaries
const loopLib=version=>`//@version=${version}
library("Loop")
export risingCount(int bound) =>
    end = bound
    total = 0
    for i = 0 to end
        total += 1
        end -= 1
    total
export fallingCount(int bound) =>
    end = 0
    total = 0
    for i = bound to end
        total += 1
        end += 1
    total`;
test('a mixed-version script uses its library loop boundaries for growing and shrinking counters',()=>{
 const source=`indicator("Loop versions")
import demo/Old/1 as old
import demo/Modern/1 as modern
plot(old.risingCount(6))
plot(modern.risingCount(6))
plot(old.fallingCount(6))
plot(modern.fallingCount(6))`;
 const r=run(6,source,{}, {'demo/Old/1':loopLib(5),'demo/Modern/1':loopLib(6)});
 assert.deepEqual(r.plots.map(p=>p.v),[7,4,7,4].map(x=>Array(12).fill(x)));
});

test('negative collection indices use the owner of the operation, not the array or script owner',()=>{
 const lib=(version,method)=>`//@version=${version}
library("Index")
export tail(array<float> values, int at) => ${method?'values.get(at)':'array.get(values,at)'}`;
 const source=`indicator("Index versions")
import demo/OldIndex/1 as old
import demo/NewIndex/1 as modern
values = array.from(5.0,7.0,9.0)
plot(modern.tail(values,-1))
plot(old.tail(values,1))
plot(values.get(-2))`;
 const deps={'demo/OldIndex/1':lib(5,true),'demo/NewIndex/1':lib(6,false)};
 assert.deepEqual(run(6,source,{},deps).plots.map(p=>p.v),[9,7,7].map(x=>Array(12).fill(x)));
 assert.throws(()=>run(6,source.replace('old.tail(values,1)','old.tail(values,-1)'),{},deps),/Collection index or size out of bounds/);
});

test('boolean history in ta.change follows the calling expression version inside each library',()=>{
 const lib=version=>`//@version=${version}
library("Signal")
export flip(bool signal) => ta.change(signal) ? 1 : 0`;
 const source=`indicator("Boolean history")
import demo/OldSignal/1 as old
import demo/NewSignal/1 as modern
plot(old.flip(barstate.isfirst))
plot(modern.flip(barstate.isfirst))
plot(ta.change(barstate.isfirst) ? 1 : 0)`;
 const r=run(6,source,{}, {'demo/OldSignal/1':lib(5),'demo/NewSignal/1':lib(6)});
 assert.deepEqual(r.plots.map(p=>p.v.slice(0,4)),[[0,1,0,0],[1,1,0,0],[1,1,0,0]]);
});
