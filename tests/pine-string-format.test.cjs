const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script.js');
const bars=Array.from({length:8},(_,i)=>({time:1700000000+i*60,open:100,high:102,low:98,close:101,volume:100}));
const run=(src,opts={})=>P.run('pine','indicator("Strings")\n'+src,bars,opts);
test('documented numeric formatting, positional placeholders and split',()=>{
 const r=run('if barstate.islast\n    alert(str.tostring(12.3456,"0.00")+"|"+str.tostring(0.125,"0.0%")+"|"+str.tostring(12.345,format.percent)+"|"+str.tostring(12.374,format.mintick)+"|"+str.format("{0}:{1}", "X", 2))\nplot(array.size(str.split("a,b,c",",")))',{mintick:.25});
 assert.equal(r.historicalAlerts[0].message,'12.35|12.5%|12.35%|12.25|X:2');
 assert.deepEqual(r.plots[0].v,Array(8).fill(3));
});
test('formatted arrays and repeated strings',()=>{const r=run('if barstate.islast\n    alert(str.tostring(array.from(1.25,2.5),"0.00")+"|"+str.repeat("ab",3))\nplot(close)');assert.equal(r.historicalAlerts[0].message,'[1.25, 2.50]|ababab');});
test('unsupported formats and unverified ticks fail explicitly',()=>{assert.throws(()=>run('plot(str.length(str.tostring(close,format.volume)))'),/Unsupported numeric formatting/);assert.throws(()=>run('plot(str.length(str.tostring(close,format.mintick)))'),/Verified minimum tick/);assert.throws(()=>run('plot(str.length(str.format("{0,date}",time)))'),/modifiers/);});
