'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const fixture=require('./fixtures/pine/magnifier-short-limit.json');
const {compare}=require('../scripts/pine-conformance.cjs');

test('offline CLI matches short entry and target on separate intrabars of one chart candle',()=>{
 const run=spawnSync(process.execPath,[path.join(__dirname,'../scripts/pine-conformance.cjs'),
  path.join(__dirname,'fixtures/pine/magnifier-short-limit.json')],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 const report=JSON.parse(run.stdout);
 assert.equal(report.passed,1);
 assert.equal(report.results[0].checks,11);
 assert.equal(report.referenceParityVerified,false);
});
test('same chart candles close one bar later without intrabars or when the low comes before entry',()=>{
 const before=fixture.bars[1].time;
 const variants=[{...fixture,source:fixture.source.replace('use_bar_magnifier=true','use_bar_magnifier=false')},structuredClone(fixture)];
 // Keep the 3-minute OHLC unchanged; in this path the low precedes the sell limit.
 const lower=variants[1].options.magnifierBars;
 Object.assign(lower[3],{open:100,high:100,low:89,close:95});
 Object.assign(lower[4],{open:95,high:112,low:95,close:108});
 Object.assign(lower[5],{open:108,high:108,low:100,close:100});
 for(const variant of variants){
  const result=compare(variant);
  assert.equal(result.passed,false);
  assert.equal(result.firstMismatch.bar,1);
  assert.deepEqual(result.diffs.find(d=>d.path==='trade 0 t1'),
   {path:'trade 0 t1',actual:before+180,expected:before+60,bar:1,time:before});
 }
});
