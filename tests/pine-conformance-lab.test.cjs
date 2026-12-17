'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{compare}=require('../scripts/pine-conformance.cjs');
const B=Array.from({length:24},(_,i)=>({time:1700006400+60*i,open:100+i,high:102+i,low:99+i,close:101+i}));
test('reference oracle detects an actual value mismatch rather than comparing engine against itself',()=>{
 const fixture={id:'oracle-sma',source:'indicator("SMA")\nplot(ta.sma(close,3))',baseSec:60,bars:B,provenance:{kind:'analytic',origin:'Arithmetic mean of three successive unit-spaced closes'},reference:{plots:[B.map((b,i)=>i<2?null:b.close-1)]}};
 const q=compare(fixture);assert.equal(q.passed,true);assert.equal(q.checks,26);assert.equal(q.mismatches,0);assert.match(q.sourceSHA256,/^[a-f0-9]{64}$/);
 fixture.reference.plots[0][10]+=1;const wrong=compare(fixture);assert.equal(wrong.passed,false);assert.equal(wrong.mismatches,1);
});
test('conformance requires provenance and actual reference assertions',()=>{assert.throws(()=>compare({id:'no-reference',bars:B,source:'indicator("x")\nplot(close)'}),/origin/);});
